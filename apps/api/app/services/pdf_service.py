from datetime import date, datetime
from decimal import Decimal, ROUND_HALF_UP
from html import escape
import os
from pathlib import Path
import re
from tempfile import NamedTemporaryFile
from typing import Any
from urllib.parse import urlparse
from urllib.request import Request, urlopen

from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_LEFT, TA_RIGHT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.lib.utils import ImageReader
from reportlab.graphics.shapes import Circle, Drawing, String
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen import canvas as pdf_canvas
from reportlab.platypus import (
    Flowable,
    Image,
    KeepTogether,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)

API_ROOT = Path(__file__).resolve().parents[2]
GENERATED_PDF_DIR = API_ROOT / "generated_pdfs"
PDF_URL_PREFIX = "generated_pdfs"
COMPANY_ASSETS_BUCKET = "company-assets"
PDF_ASSETS_DIR = API_ROOT / "app" / "assets" / "pdf"
PDF_ICON_DIR = PDF_ASSETS_DIR / "icons"
PDF_HEADER_BG_PATH = PDF_ASSETS_DIR / "header-bg.png"
ACCENT_COLOR = colors.HexColor("#B78A55")
INK_COLOR = colors.HexColor("#111827")
MUTED_COLOR = colors.HexColor("#64748B")
BORDER_COLOR = colors.HexColor("#D7DEE8")
SOFT_BG_COLOR = colors.HexColor("#F7F4EF")
TABLE_HEADER_COLOR = colors.HexColor("#1F2937")
PREMIUM_NAVY = colors.HexColor("#13213A")
PREMIUM_GOLD = colors.HexColor("#C89B4A")
PREMIUM_BG = colors.HexColor("#F8F6F2")
PREMIUM_BORDER = colors.HexColor("#E6E8EC")
PREMIUM_INK = colors.HexColor("#07111F")
PREMIUM_MUTED = colors.HexColor("#5D6B82")
CURRENCY_FONT_NAME = "MeasureQuoteCurrency"
CURRENCY_FONT_PATHS = [
    Path("C:/Windows/Fonts/arial.ttf"),
    Path("C:/Windows/Fonts/segoeui.ttf"),
    Path("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"),
    Path("/Library/Fonts/Arial Unicode.ttf"),
]


def _as_decimal(value: Any) -> Decimal:
    if value is None:
        return Decimal("0")
    return value if isinstance(value, Decimal) else Decimal(str(value))


def _indian_number_format(value: Decimal, places: int = 2) -> str:
    quantizer = Decimal("1") if places == 0 else Decimal("1").scaleb(-places)
    rounded = value.quantize(quantizer, rounding=ROUND_HALF_UP)
    sign = "-" if rounded < 0 else ""
    normalized = f"{abs(rounded):.{places}f}"
    integer_part, _, decimal_part = normalized.partition(".")
    if len(integer_part) > 3:
        last_three = integer_part[-3:]
        leading = integer_part[:-3]
        groups = []
        while len(leading) > 2:
            groups.insert(0, leading[-2:])
            leading = leading[:-2]
        if leading:
            groups.insert(0, leading)
        integer_part = ",".join([*groups, last_three])
    return f"{sign}{integer_part}{f'.{decimal_part}' if places > 0 else ''}"


def _currency_format(value: Any, prefix: str) -> str:
    return f"{prefix}{_indian_number_format(_as_decimal(value), 2)}"


def _quantity(value: Any) -> str:
    quantity = _as_decimal(value).quantize(Decimal("0.001"), rounding=ROUND_HALF_UP)
    text = _indian_number_format(quantity, 3)
    return text.rstrip("0").rstrip(".")


def _percent_text(value: Any) -> str:
    percent = _as_decimal(value).quantize(Decimal("0.001"), rounding=ROUND_HALF_UP)
    text = f"{percent.normalize():f}"
    if "." in text:
        text = text.rstrip("0").rstrip(".")
    return text or "0"


def _text(value: Any, fallback: str = "-") -> str:
    if value is None:
        return fallback
    text = str(value).strip()
    return text if text else fallback


def _optional_text(value: Any) -> str:
    return _text(value, "")


def _upper_text(value: Any, fallback: str = "-") -> str:
    return _text(value, fallback).upper()


def _paragraph_text(value: Any, fallback: str = "-") -> str:
    return escape(_upper_text(value, fallback)).replace("\n", "<br/>")


def _paragraph_value_text(value: Any, fallback: str = "-") -> str:
    return escape(_text(value, fallback)).replace("\n", "<br/>")


def _date_text(value: Any) -> str:
    if isinstance(value, datetime | date):
        return value.strftime("%d %b %Y").upper()
    return _upper_text(value)


def _filename_part(value: Any) -> str:
    cleaned = re.sub(r"[^A-Za-z0-9_.-]+", "_", _text(value, "quotation"))
    return cleaned.strip("._") or "quotation"


def _register_currency_font() -> tuple[str, str]:
    for font_path in CURRENCY_FONT_PATHS:
        if not font_path.exists():
            continue
        try:
            pdfmetrics.getFont(CURRENCY_FONT_NAME)
        except KeyError:
            pdfmetrics.registerFont(TTFont(CURRENCY_FONT_NAME, str(font_path)))
        return CURRENCY_FONT_NAME, "\u20b9"
    return "Helvetica", "INR "


def _build_styles() -> tuple[dict[str, ParagraphStyle], str, str]:
    currency_font, currency_prefix = _register_currency_font()
    sample_styles = getSampleStyleSheet()
    styles = {
        "CompanyName": ParagraphStyle(
            name="CompanyName",
            parent=sample_styles["Normal"],
            fontName="Helvetica-Bold",
            fontSize=18,
            leading=21,
            textColor=INK_COLOR,
            spaceAfter=5,
        ),
        "HeaderCompanyName": ParagraphStyle(
            name="HeaderCompanyName",
            parent=sample_styles["Normal"],
            fontName="Helvetica-Bold",
            fontSize=25,
            leading=30,
            textColor=PREMIUM_NAVY,
            alignment=TA_CENTER,
            spaceAfter=0,
        ),
        "HeaderTagline": ParagraphStyle(
            name="HeaderTagline",
            parent=sample_styles["Normal"],
            fontName="Helvetica-Bold",
            fontSize=7.5,
            leading=10,
            textColor=PREMIUM_GOLD,
            alignment=TA_LEFT,
        ),
        "HeaderInfoLabel": ParagraphStyle(
            name="HeaderInfoLabel",
            parent=sample_styles["Normal"],
            fontName="Helvetica-Bold",
            fontSize=6.5,
            leading=8,
            textColor=PREMIUM_INK,
        ),
        "HeaderInfoValue": ParagraphStyle(
            name="HeaderInfoValue",
            parent=sample_styles["Normal"],
            fontSize=6.8,
            leading=8.4,
            textColor=PREMIUM_INK,
        ),
        "DocumentTitle": ParagraphStyle(
            name="DocumentTitle",
            parent=sample_styles["Normal"],
            fontName="Helvetica-Bold",
            fontSize=16,
            leading=19,
            textColor=TABLE_HEADER_COLOR,
            alignment=TA_LEFT,
            spaceAfter=3,
        ),
        "QuoteMeta": ParagraphStyle(
            name="QuoteMeta",
            parent=sample_styles["Normal"],
            fontName="Helvetica-Bold",
            fontSize=8,
            leading=11,
            textColor=TABLE_HEADER_COLOR,
            alignment=TA_LEFT,
        ),
        "Body": ParagraphStyle(
            name="Body",
            parent=sample_styles["Normal"],
            fontSize=9,
            leading=12.5,
            textColor=INK_COLOR,
        ),
        "Muted": ParagraphStyle(
            name="Muted",
            parent=sample_styles["Normal"],
            fontSize=8,
            leading=11,
            textColor=MUTED_COLOR,
        ),
        "ContactIcon": ParagraphStyle(
            name="ContactIcon",
            parent=sample_styles["Normal"],
            fontName="Helvetica-Bold",
            fontSize=6.5,
            leading=9,
            textColor=ACCENT_COLOR,
            alignment=TA_CENTER,
        ),
        "SectionLabel": ParagraphStyle(
            name="SectionLabel",
            parent=sample_styles["Normal"],
            fontName="Helvetica-Bold",
            fontSize=8,
            leading=10,
            textColor=ACCENT_COLOR,
            spaceAfter=5,
        ),
        "RoomTitle": ParagraphStyle(
            name="RoomTitle",
            parent=sample_styles["Normal"],
            fontName="Helvetica-Bold",
            fontSize=11,
            leading=14,
            textColor=colors.white,
        ),
        "RoomSummary": ParagraphStyle(
            name="RoomSummary",
            parent=sample_styles["Normal"],
            fontName="Helvetica-Bold",
            fontSize=7.5,
            leading=10,
            textColor=MUTED_COLOR,
            alignment=TA_CENTER,
        ),
        "RoomSummaryValue": ParagraphStyle(
            name="RoomSummaryValue",
            parent=sample_styles["Normal"],
            fontName=currency_font,
            fontSize=9,
            leading=12,
            textColor=INK_COLOR,
            alignment=TA_CENTER,
        ),
        "CardTitle": ParagraphStyle(
            name="CardTitle",
            parent=sample_styles["Normal"],
            fontName="Helvetica-Bold",
            fontSize=10.5,
            leading=13,
            textColor=INK_COLOR,
            spaceAfter=4,
        ),
        "DetailPill": ParagraphStyle(
            name="DetailPill",
            parent=sample_styles["Normal"],
            fontName="Helvetica-Bold",
            fontSize=8.5,
            leading=11,
            textColor=colors.white,
            alignment=TA_LEFT,
        ),
        "DetailLabel": ParagraphStyle(
            name="DetailLabel",
            parent=sample_styles["Normal"],
            fontName="Helvetica-Bold",
            fontSize=7,
            leading=9,
            textColor=PREMIUM_MUTED,
        ),
        "DetailValue": ParagraphStyle(
            name="DetailValue",
            parent=sample_styles["Normal"],
            fontName="Helvetica-Bold",
            fontSize=8.2,
            leading=10.5,
            textColor=PREMIUM_INK,
        ),
        "TableHeader": ParagraphStyle(
            name="TableHeader",
            parent=sample_styles["Normal"],
            fontName="Helvetica-Bold",
            fontSize=8,
            leading=10,
            textColor=colors.white,
            alignment=TA_CENTER,
        ),
        "TableBody": ParagraphStyle(
            name="TableBody",
            parent=sample_styles["Normal"],
            fontSize=8.5,
            leading=11.5,
            textColor=INK_COLOR,
        ),
        "TableCenter": ParagraphStyle(
            name="TableCenter",
            parent=sample_styles["Normal"],
            fontSize=8.5,
            leading=11.5,
            textColor=INK_COLOR,
            alignment=TA_CENTER,
        ),
        "TableRight": ParagraphStyle(
            name="TableRight",
            parent=sample_styles["Normal"],
            fontName=currency_font,
            fontSize=8.5,
            leading=11.5,
            textColor=INK_COLOR,
            alignment=TA_RIGHT,
        ),
        "TotalsLabel": ParagraphStyle(
            name="TotalsLabel",
            parent=sample_styles["Normal"],
            fontSize=9,
            leading=12,
            textColor=MUTED_COLOR,
        ),
        "TotalsValue": ParagraphStyle(
            name="TotalsValue",
            parent=sample_styles["Normal"],
            fontName=currency_font,
            fontSize=9,
            leading=12,
            textColor=INK_COLOR,
            alignment=TA_RIGHT,
        ),
        "GrandTotalLabel": ParagraphStyle(
            name="GrandTotalLabel",
            parent=sample_styles["Normal"],
            fontName="Helvetica-Bold",
            fontSize=11,
            leading=14,
            textColor=colors.white,
        ),
        "GrandTotalValue": ParagraphStyle(
            name="GrandTotalValue",
            parent=sample_styles["Normal"],
            fontName=currency_font,
            fontSize=13,
            leading=16,
            textColor=colors.white,
            alignment=TA_RIGHT,
        ),
        "RoomTotalValue": ParagraphStyle(
            name="RoomTotalValue",
            parent=sample_styles["Normal"],
            fontName=currency_font,
            fontSize=10.5,
            leading=13,
            textColor=colors.white,
            alignment=TA_RIGHT,
        ),
        "Signature": ParagraphStyle(
            name="Signature",
            parent=sample_styles["Normal"],
            fontName="Helvetica-Bold",
            fontSize=9,
            leading=12,
            textColor=INK_COLOR,
            alignment=TA_CENTER,
        ),
    }
    return styles, currency_font, currency_prefix


def _field(
    label: str,
    value: Any,
    styles: dict[str, ParagraphStyle],
    fallback: str = "-",
) -> Paragraph:
    field_text = (
        f"<font color='#64748B'>{escape(_upper_text(label))}</font><br/>"
        f"<b>{_paragraph_text(value, fallback)}</b>"
    )
    return Paragraph(field_text, styles["Body"])


def _hex(color: colors.Color) -> str:
    return f"#{int(color.red * 255):02X}{int(color.green * 255):02X}{int(color.blue * 255):02X}"


def _pdf_icon_path(name: str) -> Path | None:
    path = PDF_ICON_DIR / name
    return path if path.exists() else None


class _IconBadge(Flowable):
    def __init__(self, icon_path: Path, *, size: float, icon_scale: float = 0.55) -> None:
        super().__init__()
        self.icon_path = icon_path
        self.width = size
        self.height = size
        self.icon_size = size * icon_scale

    def wrap(self, availWidth: float, availHeight: float) -> tuple[float, float]:
        return self.width, self.height

    def draw(self) -> None:
        radius = self.width / 2
        self.canv.saveState()
        self.canv.setFillColor(PREMIUM_GOLD)
        self.canv.setStrokeColor(PREMIUM_GOLD)
        self.canv.circle(radius, radius, radius, fill=1, stroke=0)
        try:
            image = ImageReader(str(self.icon_path))
            offset = (self.width - self.icon_size) / 2
            self.canv.drawImage(
                image,
                offset,
                offset,
                width=self.icon_size,
                height=self.icon_size,
                preserveAspectRatio=True,
                mask="auto",
            )
        except Exception:
            pass
        self.canv.restoreState()


class _PillLabel(Flowable):
    def __init__(self, text: str, *, width: float, height: float, font_size: float = 8.5) -> None:
        super().__init__()
        self.text = text
        self.width = width
        self.height = height
        self.font_size = font_size

    def wrap(self, availWidth: float, availHeight: float) -> tuple[float, float]:
        return self.width, self.height

    def draw(self) -> None:
        radius = self.height / 2
        self.canv.saveState()
        self.canv.setFillColor(PREMIUM_NAVY)
        self.canv.roundRect(0, 0, self.width, self.height, radius, fill=1, stroke=0)
        self.canv.setFillColor(colors.white)
        self.canv.setFont("Helvetica-Bold", self.font_size)
        self.canv.drawString(8, (self.height - self.font_size) / 2 + 1.3, self.text)
        self.canv.restoreState()


class _HeaderBanner(Flowable):
    def __init__(
        self,
        content: Table,
        *,
        flow_width: float,
        draw_width: float,
        height: float,
        draw_x_offset: float,
        right_start: float,
        right_width: float,
        background_path: Path | None,
        top_extension: float = 0,
        separator_positions: list[float] | None = None,
        background_opacity: float = 0.17,
    ) -> None:
        super().__init__()
        self.content = content
        self.width = flow_width
        self.draw_width = draw_width
        self.height = height
        self.draw_x_offset = draw_x_offset
        self.top_extension = top_extension
        self.right_start = right_start
        self.right_width = right_width
        self.background_path = background_path
        self.separator_positions = separator_positions or []
        self.background_opacity = background_opacity
        self._content_size = (draw_width, height)

    def wrap(self, availWidth: float, availHeight: float) -> tuple[float, float]:
        self._content_size = self.content.wrap(self.draw_width, availHeight)
        return self.width, self.height

    def draw(self) -> None:
        self.canv.saveState()
        self.canv.setFillColor(colors.white)
        self.canv.rect(self.draw_x_offset, 0, self.draw_width, self.height, fill=1, stroke=0)
        if self.background_path is not None and self.background_path.exists():
            try:
                self.canv.saveState()
                if hasattr(self.canv, "setFillAlpha"):
                    self.canv.setFillAlpha(self.background_opacity)
                self.canv.drawImage(
                    str(self.background_path),
                    self.draw_x_offset + self.right_start,
                    0,
                    width=self.right_width,
                    height=self.height,
                    preserveAspectRatio=True,
                    anchor="c",
                    mask="auto",
                )
                self.canv.restoreState()
            except Exception:
                pass
        content_width, content_height = self._content_size
        self.content.drawOn(self.canv, self.draw_x_offset, max((self.height - content_height) / 2, 0))
        header_bottom_y = 0
        header_top_y = self.height + self.top_extension
        self.canv.setStrokeColor(PREMIUM_GOLD)
        self.canv.setLineWidth(0.45 * mm)
        for separator_x in self.separator_positions:
            separator_canvas_x = self.draw_x_offset + separator_x
            self.canv.line(separator_canvas_x, header_top_y, separator_canvas_x, header_bottom_y)
        self.canv.restoreState()


class _FullBleedGoldDivider(Flowable):
    def __init__(self, *, flow_width: float, draw_width: float, draw_x_offset: float, height: float = 3.2 * mm) -> None:
        super().__init__()
        self.width = flow_width
        self.draw_width = draw_width
        self.draw_x_offset = draw_x_offset
        self.height = height

    def wrap(self, availWidth: float, availHeight: float) -> tuple[float, float]:
        return self.width, self.height

    def draw(self) -> None:
        self.canv.saveState()
        self.canv.setFillColor(PREMIUM_GOLD)
        self.canv.rect(self.draw_x_offset, 0, self.draw_width, self.height, fill=1, stroke=0)
        self.canv.restoreState()


def _icon_badge(name: str, *, size: float, icon_scale: float = 0.55) -> Flowable:
    icon_path = _pdf_icon_path(name)
    if icon_path is None:
        return Spacer(size, size)
    return _IconBadge(icon_path, size=size, icon_scale=icon_scale)


def _circle_badge(
    text: str,
    *,
    size: float = 8 * mm,
    fill_color: colors.Color = PREMIUM_GOLD,
    text_color: colors.Color = colors.white,
    font_size: float = 7,
) -> Drawing:
    drawing = Drawing(size, size)
    radius = size / 2
    drawing.add(Circle(radius, radius, radius, fillColor=fill_color, strokeColor=fill_color, strokeWidth=0))
    drawing.add(
        String(
            radius,
            radius - (font_size * 0.35),
            text,
            textAnchor="middle",
            fontName="Helvetica-Bold",
            fontSize=font_size,
            fillColor=text_color,
        )
    )
    return drawing


def _initials(value: str) -> str:
    parts = [part for part in re.split(r"\s+", value.strip()) if part]
    if not parts:
        return "MQ"
    return "".join(part[0] for part in parts[:2]).upper()


def _header_company_name_text(company_name: str) -> str:
    words = [word for word in re.split(r"\s+", company_name.strip()) if word]
    if len(words) <= 1:
        return escape(company_name)
    midpoint = max(1, len(words) // 2)
    return f"{escape(' '.join(words[:midpoint]))}<br/>{escape(' '.join(words[midpoint:]))}"


def _logo_fallback(company_name: str, styles: dict[str, ParagraphStyle]) -> Table:
    initials = _initials(company_name)
    mark = Paragraph(
        f"<font color='{_hex(PREMIUM_GOLD)}'>{escape(initials)}</font>",
        ParagraphStyle(
            name="LogoFallbackMark",
            parent=styles["Body"],
            fontName="Helvetica-Bold",
            fontSize=31,
            leading=35,
            alignment=TA_CENTER,
            textColor=PREMIUM_GOLD,
        ),
    )
    name = Paragraph(
        escape(company_name),
        ParagraphStyle(
            name="LogoFallbackName",
            parent=styles["Muted"],
            fontName="Helvetica-Bold",
            fontSize=8.6,
            leading=10.5,
            alignment=TA_CENTER,
            textColor=PREMIUM_NAVY,
        ),
    )
    table = Table([[mark], [name]], colWidths=[58 * mm], hAlign="CENTER")
    table.setStyle(
        TableStyle(
            [
                ("BOX", (0, 0), (-1, -1), 0.45, PREMIUM_BORDER),
                ("BACKGROUND", (0, 0), (-1, -1), colors.white),
                ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                ("LEFTPADDING", (0, 0), (-1, -1), 4),
                ("RIGHTPADDING", (0, 0), (-1, -1), 4),
                ("TOPPADDING", (0, 0), (-1, -1), 4),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
            ]
        )
    )
    return table


def _header_info_table(
    *,
    address: str,
    phone: str,
    email: str,
    website: str,
    gst_number: str,
    styles: dict[str, ParagraphStyle],
) -> Table | Spacer:
    rows: list[list[Any]] = []
    for icon, label, value in (
        ("location.png", "ADDRESS", address),
        ("phone.png", "TEL", phone),
        ("email.png", "MAIL", email),
        ("website.png", "WEB", website),
        ("gst.png", "GST NO", gst_number),
    ):
        if value:
            label_value = (
                f"<font color='{_hex(PREMIUM_INK)}'><b>{escape(label)}</b></font><br/>"
                f"{_paragraph_value_text(value, '')}"
            )
            rows.append(
                [
                    _icon_badge(icon, size=5.4 * mm, icon_scale=0.58),
                    Paragraph(label_value, styles["HeaderInfoValue"]),
                ]
            )

    if not rows:
        return Spacer(1, 0)

    table = Table(rows, colWidths=[7.2 * mm, 61 * mm], hAlign="LEFT")
    table.setStyle(
        TableStyle(
            [
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("LEFTPADDING", (0, 0), (-1, -1), 0),
                ("RIGHTPADDING", (0, 0), (-1, -1), 2),
                ("TOPPADDING", (0, 0), (-1, -1), 1),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 2),
            ]
        )
    )
    return table


def _premium_header(
    *,
    company_name: str,
    logo: Image | None,
    address: str,
    phone: str,
    email: str,
    website: str,
    gst_number: str,
    styles: dict[str, ParagraphStyle],
    width: float,
    page_width: float,
    left_margin: float,
    top_margin: float,
) -> list[Any]:
    logo_content: Any = logo if logo is not None else _logo_fallback(company_name, styles)
    if logo is not None:
        logo.hAlign = "CENTER"

    center_content = Paragraph(_header_company_name_text(company_name), styles["HeaderCompanyName"])
    right_content = _header_info_table(
        address=address,
        phone=phone,
        email=email,
        website=website,
        gst_number=gst_number,
        styles=styles,
    )
    header_height = 52 * mm
    logo_width = 67 * mm
    separator_width = 0.45 * mm
    center_width = 72 * mm
    right_width = page_width - logo_width - (separator_width * 2) - center_width
    header = Table(
        [[logo_content, "", center_content, "", right_content]],
        colWidths=[logo_width, separator_width, center_width, separator_width, right_width],
        rowHeights=[header_height],
    )
    header.setStyle(
        TableStyle(
            [
                ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                ("LEFTPADDING", (0, 0), (-1, -1), 6),
                ("RIGHTPADDING", (0, 0), (-1, -1), 6),
                ("TOPPADDING", (0, 0), (-1, -1), 5),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
                ("LEFTPADDING", (0, 0), (0, 0), 2),
                ("RIGHTPADDING", (0, 0), (0, 0), 2),
                ("TOPPADDING", (0, 0), (0, 0), 0),
                ("BOTTOMPADDING", (0, 0), (0, 0), 0),
                ("LEFTPADDING", (1, 0), (1, 0), 0),
                ("RIGHTPADDING", (1, 0), (1, 0), 0),
                ("TOPPADDING", (1, 0), (1, 0), 0),
                ("BOTTOMPADDING", (1, 0), (1, 0), 0),
                ("LEFTPADDING", (3, 0), (3, 0), 0),
                ("RIGHTPADDING", (3, 0), (3, 0), 0),
                ("TOPPADDING", (3, 0), (3, 0), 0),
                ("BOTTOMPADDING", (3, 0), (3, 0), 0),
            ]
        )
    )
    banner = _HeaderBanner(
        header,
        flow_width=width,
        draw_width=page_width,
        height=header_height,
        draw_x_offset=-left_margin,
        right_start=logo_width + separator_width + center_width + separator_width,
        right_width=right_width,
        background_path=PDF_HEADER_BG_PATH,
        top_extension=top_margin,
        separator_positions=[logo_width, logo_width + separator_width + center_width],
        background_opacity=0.18,
    )
    divider = _FullBleedGoldDivider(
        flow_width=width,
        draw_width=page_width,
        draw_x_offset=-left_margin,
    )
    return [banner, divider, Spacer(1, 11)]


def _details_card(
    *,
    title: str,
    icon_name: str,
    fields: list[tuple[str, Any, str]],
    styles: dict[str, ParagraphStyle],
) -> Table:
    header = Table(
        [[_icon_badge(icon_name, size=9.6 * mm, icon_scale=0.54), _PillLabel(title, width=36 * mm, height=6.8 * mm)]],
        colWidths=[10.4 * mm, 39 * mm],
    )
    header.setStyle(
        TableStyle(
            [
                ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                ("LEFTPADDING", (0, 0), (-1, -1), 0),
                ("RIGHTPADDING", (0, 0), (-1, -1), 0),
                ("TOPPADDING", (0, 0), (-1, -1), 0),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 0),
            ]
        )
    )
    rows: list[list[Any]] = [[header, ""]]
    for label, value, fallback in fields:
        rows.append(
            [
                Paragraph(escape(_upper_text(label, "")), styles["DetailLabel"]),
                Paragraph(_paragraph_value_text(value, fallback), styles["DetailValue"]),
            ]
        )

    card = Table(rows, colWidths=[31 * mm, 47 * mm], hAlign="LEFT")
    style_commands: list[tuple[Any, ...]] = [
        ("SPAN", (0, 0), (-1, 0)),
        ("BACKGROUND", (0, 0), (-1, -1), colors.white),
        ("BOX", (0, 0), (-1, -1), 0.45, PREMIUM_BORDER),
        ("ROUNDEDCORNERS", [5]),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("LEFTPADDING", (0, 0), (-1, -1), 9),
        ("RIGHTPADDING", (0, 0), (-1, -1), 9),
        ("TOPPADDING", (0, 0), (-1, -1), 8),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 8),
        ("TOPPADDING", (0, 0), (-1, 0), 0),
        ("BOTTOMPADDING", (0, 0), (-1, 0), 9),
    ]
    for row_index in range(1, len(rows) - 1):
        style_commands.append(("LINEBELOW", (0, row_index), (-1, row_index), 0.3, PREMIUM_BORDER))
    card.setStyle(TableStyle(style_commands))
    return card


def _company_details_table(
    *,
    address: str,
    phone: str,
    email: str,
    website: str,
    gst_number: str,
    styles: dict[str, ParagraphStyle],
) -> Table | Spacer:
    rows: list[list[Any]] = []
    if address:
        rows.append(
            [
                Paragraph("ADDRESS", styles["ContactIcon"]),
                Paragraph(_paragraph_value_text(address, ""), styles["Muted"]),
            ]
        )
    for label, value in (("TEL", phone), ("MAIL", email), ("WEB", website)):
        if value:
            rows.append(
                [
                    Paragraph(label, styles["ContactIcon"]),
                    Paragraph(_paragraph_value_text(value, ""), styles["Muted"]),
                ]
            )
    if gst_number:
        rows.append(
            [
                Paragraph("GST NO", styles["ContactIcon"]),
                Paragraph(_paragraph_value_text(gst_number, ""), styles["Muted"]),
            ]
        )

    if not rows:
        return Spacer(1, 0)

    table = Table(rows, colWidths=[18 * mm, 96 * mm], hAlign="LEFT")
    table.setStyle(
        TableStyle(
            [
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("LEFTPADDING", (0, 0), (-1, -1), 0),
                ("RIGHTPADDING", (0, 0), (-1, -1), 2),
                ("TOPPADDING", (0, 0), (-1, -1), 1),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 1),
                ("BACKGROUND", (0, 0), (0, -1), colors.HexColor("#FBF7F1")),
            ]
        )
    )
    return table


def _payment_details_block(
    *,
    company: dict[str, Any],
    qr_code: Image | None,
    styles: dict[str, ParagraphStyle],
) -> Table | None:
    detail_rows: list[list[Any]] = []
    for label, key in (
        ("BANK NAME", "bank_name"),
        ("ACCOUNT HOLDER", "bank_account_holder"),
        ("ACCOUNT NUMBER", "bank_account_number"),
        ("IFSC", "bank_ifsc"),
        ("BRANCH", "bank_branch"),
        ("UPI ID", "upi_id"),
    ):
        value = _text(company.get(key), "")
        if value:
            detail_rows.append(
                [
                    Paragraph(label, styles["ContactIcon"]),
                    Paragraph(_paragraph_value_text(value, ""), styles["Muted"]),
                ]
            )

    if not detail_rows and qr_code is None:
        return None

    left_content: list[Any] = [Paragraph("PAYMENT DETAILS", styles["SectionLabel"])]
    if detail_rows:
        details = Table(detail_rows, colWidths=[34 * mm, 75 * mm], hAlign="LEFT")
        details.setStyle(
            TableStyle(
                [
                    ("VALIGN", (0, 0), (-1, -1), "TOP"),
                    ("LEFTPADDING", (0, 0), (-1, -1), 0),
                    ("RIGHTPADDING", (0, 0), (-1, -1), 4),
                    ("TOPPADDING", (0, 0), (-1, -1), 2),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 2),
                ]
            )
        )
        left_content.append(details)

    if qr_code is not None:
        qr_code.hAlign = "CENTER"
        qr_content: list[Any] = [
            Paragraph("UPI QR CODE", styles["SectionLabel"]),
            Spacer(1, 4),
            qr_code,
        ]
        table = Table([[left_content, qr_content]], colWidths=[116 * mm, 40 * mm])
    else:
        table = Table([[left_content]], colWidths=[156 * mm])

    table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#FBFCFE")),
                ("BOX", (0, 0), (-1, -1), 0.5, BORDER_COLOR),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("LEFTPADDING", (0, 0), (-1, -1), 10),
                ("RIGHTPADDING", (0, 0), (-1, -1), 10),
                ("TOPPADDING", (0, 0), (-1, -1), 10),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 10),
            ]
        )
    )
    if qr_code is not None:
        table.setStyle(TableStyle([("INNERGRID", (0, 0), (-1, -1), 0.35, BORDER_COLOR)]))
    return table


def _fit_canvas_text(canvas: Any, text: str, font_name: str, font_size: float, max_width: float) -> str:
    if pdfmetrics.stringWidth(text, font_name, font_size) <= max_width:
        return text

    ellipsis = "..."
    trimmed = text
    while trimmed and pdfmetrics.stringWidth(f"{trimmed}{ellipsis}", font_name, font_size) > max_width:
        trimmed = trimmed[:-1]
    return f"{trimmed.rstrip()}{ellipsis}" if trimmed else ellipsis


class _LastPageFooterCanvas(pdf_canvas.Canvas):
    def __init__(self, *args: Any, footer_config: dict[str, Any], **kwargs: Any) -> None:
        super().__init__(*args, **kwargs)
        self._saved_page_states: list[dict[str, Any]] = []
        self._footer_config = footer_config

    def showPage(self) -> None:
        self._saved_page_states.append(dict(self.__dict__))
        self._startPage()

    def save(self) -> None:
        page_count = len(self._saved_page_states)
        for page_number, page_state in enumerate(self._saved_page_states, start=1):
            self.__dict__.update(page_state)
            _draw_page_footer(
                self,
                page_number=page_number,
                show_thank_you=page_number == page_count,
                **self._footer_config,
            )
            super().showPage()
        super().save()


def _draw_page_footer(
    canvas: Any,
    *,
    page_number: int,
    page_width: float,
    left_margin: float,
    right_margin: float,
    company_name: str,
    footer_address: str,
    footer_contact: str,
    show_thank_you: bool,
) -> None:
    canvas.saveState()
    max_width = page_width - left_margin - right_margin
    canvas.setStrokeColor(BORDER_COLOR)
    canvas.setLineWidth(0.35)
    canvas.line(
        left_margin,
        25 * mm,
        page_width - right_margin,
        25 * mm,
    )
    if show_thank_you:
        canvas.setFillColor(INK_COLOR)
        canvas.setFont("Helvetica-Bold", 8)
        canvas.drawCentredString(
            page_width / 2,
            20 * mm,
            _fit_canvas_text(
                canvas,
                f"THANK YOU FOR CHOOSING {company_name}",
                "Helvetica-Bold",
                8,
                max_width,
            ),
        )
    canvas.setFillColor(MUTED_COLOR)
    canvas.setFont("Helvetica", 7)
    canvas.drawCentredString(
        page_width / 2,
        15.5 * mm if show_thank_you else 18 * mm,
        _fit_canvas_text(canvas, footer_address, "Helvetica", 7, max_width),
    )
    canvas.drawCentredString(
        page_width / 2,
        11 * mm if show_thank_you else 13.5 * mm,
        _fit_canvas_text(canvas, footer_contact, "Helvetica", 7, max_width),
    )
    canvas.drawCentredString(page_width / 2, 6.5 * mm, f"PAGE {page_number}")
    canvas.restoreState()


def _money_paragraph(
    value: Any,
    currency_prefix: str,
    style: ParagraphStyle,
) -> Paragraph:
    return Paragraph(
        _currency_format(value, currency_prefix),
        style,
    )


def _split_tax_amount(value: Any) -> tuple[Decimal, Decimal]:
    total_tax = _as_decimal(value)
    sgst = (total_tax / Decimal("2")).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    return sgst, total_tax - sgst


def _room_sort_value(value: Any) -> int:
    try:
        return int(value)
    except (TypeError, ValueError):
        return 9999


def _group_lines_by_room(lines: list[dict[str, Any]]) -> list[dict[str, Any]]:
    groups: dict[str, dict[str, Any]] = {}
    for line in lines:
        room_id = _text(line.get("room_id"), "unassigned")
        group = groups.setdefault(
            room_id,
            {
                "room_id": room_id,
                "room_name": _upper_text(line.get("room_name"), "UNASSIGNED BOQ ITEMS"),
                "room_sort_order": _room_sort_value(line.get("room_sort_order")),
                "lines": [],
            },
        )
        group["lines"].append(line)

    if not groups and not lines:
        groups["unassigned"] = {
            "room_id": "unassigned",
            "room_name": "UNASSIGNED BOQ ITEMS",
            "room_sort_order": 9999,
            "lines": [],
        }

    return sorted(
        groups.values(),
        key=lambda group: (group["room_sort_order"], group["room_name"]),
    )


def _room_totals(lines: list[dict[str, Any]]) -> tuple[Decimal, Decimal, str, str]:
    total_quantity = sum((_as_decimal(line.get("quantity")) for line in lines), Decimal("0"))
    room_total = sum((_as_decimal(line.get("amount")) for line in lines), Decimal("0"))
    units = {_upper_text(line.get("unit")) for line in lines if _text(line.get("unit"), "")}
    rates = {_as_decimal(line.get("rate")) for line in lines}
    unit_label = next(iter(units)) if len(units) == 1 else "MIXED"
    rate_label = "MIXED RATES" if len(rates) != 1 else ""
    return total_quantity, room_total, unit_label, rate_label


def _room_pricing_table(
    *,
    room_group: dict[str, Any],
    styles: dict[str, ParagraphStyle],
    currency_prefix: str,
) -> Table:
    room_lines = room_group["lines"]
    total_quantity, room_total, unit_label, rate_label = _room_totals(room_lines)
    if not rate_label and room_lines:
        rate_label = (
            f"{_currency_format(room_lines[0].get('rate'), currency_prefix)} / "
            f"{unit_label if unit_label != 'MIXED' else 'UNIT'}"
        )

    rows: list[list[Any]] = [
        [Paragraph(_paragraph_text(room_group["room_name"]), styles["RoomTitle"]), "", "", "", ""],
        [
            Paragraph("TOTAL QUANTITY", styles["RoomSummary"]),
            Paragraph(f"{_quantity(total_quantity)} {unit_label}", styles["RoomSummaryValue"]),
            Paragraph("RATE", styles["RoomSummary"]),
            Paragraph(rate_label or "-", styles["RoomSummaryValue"]),
            Paragraph(f"ROOM TOTAL<br/><b>{_currency_format(room_total, currency_prefix)}</b>", styles["RoomSummaryValue"]),
        ],
        [
            Paragraph("DESCRIPTION", styles["TableHeader"]),
            Paragraph("QTY", styles["TableHeader"]),
            Paragraph("UNIT", styles["TableHeader"]),
            Paragraph("RATE", styles["TableHeader"]),
            Paragraph("AMOUNT", styles["TableHeader"]),
        ],
    ]

    for line in room_lines:
        rows.append(
            [
                Paragraph(_paragraph_text(line.get("description")), styles["TableBody"]),
                Paragraph(_quantity(line.get("quantity")), styles["TableRight"]),
                Paragraph(_paragraph_text(line.get("unit")), styles["TableCenter"]),
                _money_paragraph(line.get("rate"), currency_prefix, styles["TableRight"]),
                _money_paragraph(line.get("amount"), currency_prefix, styles["TableRight"]),
            ]
        )

    if not room_lines:
        rows.append(
            [
                Paragraph("NO LINE ITEMS.", styles["TableBody"]),
                "",
                "",
                "",
                "",
            ]
        )

    rows.append(
        [
            Paragraph("ROOM TOTAL", styles["GrandTotalLabel"]),
            "",
            "",
            "",
            _money_paragraph(room_total, currency_prefix, styles["RoomTotalValue"]),
        ]
    )

    item_start = 3
    total_row = len(rows) - 1
    table = Table(
        rows,
        colWidths=[68 * mm, 22 * mm, 18 * mm, 27 * mm, 33 * mm],
        repeatRows=3,
        rowSplitRange=(4, max(4, total_row)),
    )
    table_style_commands: list[tuple[Any, ...]] = [
        ("SPAN", (0, 0), (-1, 0)),
        ("BACKGROUND", (0, 0), (-1, 0), TABLE_HEADER_COLOR),
        ("BACKGROUND", (0, 1), (-1, 1), colors.HexColor("#F8FAFC")),
        ("BACKGROUND", (0, 2), (-1, 2), colors.HexColor("#334155")),
        ("TEXTCOLOR", (0, 2), (-1, 2), colors.white),
        ("SPAN", (0, total_row), (3, total_row)),
        ("BACKGROUND", (0, total_row), (-1, total_row), TABLE_HEADER_COLOR),
        ("LINEBELOW", (0, 0), (-1, 0), 1, ACCENT_COLOR),
        ("GRID", (0, 1), (-1, total_row), 0.25, BORDER_COLOR),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("ALIGN", (1, item_start), (1, total_row), "RIGHT"),
        ("ALIGN", (3, item_start), (4, total_row), "RIGHT"),
        ("LEFTPADDING", (0, 0), (-1, -1), 7),
        ("RIGHTPADDING", (0, 0), (-1, -1), 7),
        ("TOPPADDING", (0, 0), (-1, -1), 6),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
    ]
    if total_row > item_start:
        table_style_commands.append(
            (
                "ROWBACKGROUNDS",
                (0, item_start),
                (-1, total_row - 1),
                [colors.white, colors.HexColor("#FAFAFA")],
            )
        )
    table.setStyle(TableStyle(table_style_commands))
    return table


def _logo_suffix(url: str, content_type: str = "") -> str:
    content_type_map = {
        "image/jpeg": ".jpg",
        "image/jpg": ".jpg",
        "image/png": ".png",
        "image/gif": ".gif",
        "image/bmp": ".bmp",
    }
    if content_type in content_type_map:
        return content_type_map[content_type]

    path_suffix = Path(urlparse(url).path).suffix.lower()
    if path_suffix in {".jpg", ".jpeg", ".png", ".gif", ".bmp"}:
        return path_suffix

    return ".img"


def _company_asset_url(value: Any) -> str:
    asset_value = _text(value, "")
    if not asset_value:
        return ""
    if asset_value.startswith(("http://", "https://")):
        return asset_value

    supabase_url = os.getenv("SUPABASE_URL") or os.getenv("NEXT_PUBLIC_SUPABASE_URL")
    if not supabase_url:
        return ""

    storage_path = asset_value.lstrip("/")
    if storage_path.startswith(f"{COMPANY_ASSETS_BUCKET}/"):
        storage_path = storage_path[len(COMPANY_ASSETS_BUCKET) + 1 :]
    return f"{supabase_url.rstrip('/')}/storage/v1/object/public/{COMPANY_ASSETS_BUCKET}/{storage_path}"


def _download_logo_to_temp_file(logo_url: Any) -> Path | None:
    url = _company_asset_url(logo_url)
    if not url:
        return None

    try:
        request = Request(url, headers={"User-Agent": "MeasureQuote-OS/1.0"})
        with urlopen(request, timeout=5) as response:
            image_bytes = response.read()
            content_type = response.headers.get("Content-Type", "").split(";", 1)[0].lower()
        if not image_bytes:
            return None

        suffix = _logo_suffix(url, content_type)
        with NamedTemporaryFile(delete=False, suffix=suffix) as temp_file:
            temp_file.write(image_bytes)
            return Path(temp_file.name)
    except Exception:
        return None


def _logo_image(
    logo_url: Any,
    max_width: float = 36 * mm,
    max_height: float = 18 * mm,
) -> tuple[Image | None, Path | None]:
    temp_path = _download_logo_to_temp_file(logo_url)
    if temp_path is None:
        return None, None

    try:
        logo = Image(str(temp_path))
        if not logo.imageWidth or not logo.imageHeight:
            return None, temp_path
        scale = min(max_width / logo.imageWidth, max_height / logo.imageHeight)
        logo.drawWidth = logo.imageWidth * scale
        logo.drawHeight = logo.imageHeight * scale
        return logo, temp_path
    except Exception:
        return None, temp_path


def pdf_path_from_url(pdf_url: str) -> Path:
    normalized_url = pdf_url.replace("\\", "/").lstrip("/")
    if not normalized_url.startswith(f"{PDF_URL_PREFIX}/"):
        raise ValueError("Unsupported PDF URL.")

    pdf_path = (API_ROOT / normalized_url).resolve()
    pdf_dir = GENERATED_PDF_DIR.resolve()
    if pdf_dir != pdf_path.parent and pdf_dir not in pdf_path.parents:
        raise ValueError("PDF URL resolves outside generated PDF directory.")
    return pdf_path


def generate_quotation_pdf(
    *,
    company: dict[str, Any],
    client: dict[str, Any] | None,
    project: dict[str, Any],
    quotation: dict[str, Any],
    lines: list[dict[str, Any]],
) -> tuple[Path, str]:
    GENERATED_PDF_DIR.mkdir(parents=True, exist_ok=True)

    filename = (
        f"{_filename_part(quotation['quotation_number'])}"
        f"_v{quotation['version']}_{quotation['id']}.pdf"
    )
    pdf_path = GENERATED_PDF_DIR / filename
    pdf_url = f"{PDF_URL_PREFIX}/{filename}"

    styles, _, currency_prefix = _build_styles()
    doc = SimpleDocTemplate(
        str(pdf_path),
        pagesize=A4,
        rightMargin=16 * mm,
        leftMargin=16 * mm,
        topMargin=3 * mm,
        bottomMargin=31 * mm,
        title=f"QUOTATION {quotation['quotation_number']}",
    )

    story: list[Any] = []
    company_name = _upper_text(company.get("legal_name") or company.get("name"), "COMPANY")
    company_address = _text(company.get("address"), "")
    company_phone = _text(company.get("phone"), "")
    company_email = _text(company.get("email"), "")
    company_website = _text(company.get("website"), "")
    company_gst = _text(company.get("gst_number"), "")
    footer_address = company_address or company_name
    footer_contact = " | ".join(part for part in [company_phone, company_email] if part) or "MEASUREQUOTE OS"
    logo, logo_temp_path = _logo_image(
        company["logo_url"] if "logo_url" in company else None,
        max_width=64 * mm,
        max_height=50 * mm,
    )
    seal, seal_temp_path = _logo_image(company.get("digital_seal_url"), max_width=34 * mm, max_height=24 * mm)
    upi_qr, upi_qr_temp_path = _logo_image(company.get("upi_qr_url"), max_width=30 * mm, max_height=30 * mm)
    if logo is not None:
        logo.hAlign = "LEFT"
    if seal is not None:
        seal.hAlign = "CENTER"
    if upi_qr is not None:
        upi_qr.hAlign = "CENTER"

    story.extend(
        _premium_header(
            company_name=company_name,
            logo=logo,
            address=company_address,
            phone=company_phone,
            email=company_email,
            website=company_website,
            gst_number=company_gst,
            styles=styles,
            width=doc.width,
            page_width=A4[0],
            left_margin=doc.leftMargin,
            top_margin=doc.topMargin,
        )
    )

    client = client or {}
    client_card = _details_card(
        title="CLIENT DETAILS",
        icon_name="client.png",
        fields=[
            ("CLIENT", client.get("name"), "-"),
            ("PHONE", client.get("phone"), "-"),
            ("EMAIL", client.get("email"), "-"),
            ("BILLING ADDRESS", client.get("billing_address"), "-"),
        ],
        styles=styles,
    )
    project_card = _details_card(
        title="PROJECT DETAILS",
        icon_name="project.png",
        fields=[
            ("PROJECT", project.get("name"), "-"),
            ("TYPE", project.get("project_type"), "-"),
            ("SITE ADDRESS", project.get("site_address"), "-"),
        ],
        styles=styles,
    )
    details = Table(
        [[client_card, project_card]],
        colWidths=[78 * mm, 78 * mm],
    )
    details.setStyle(
        TableStyle(
            [
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("LEFTPADDING", (0, 0), (-1, -1), 0),
                ("RIGHTPADDING", (0, 0), (-1, -1), 0),
                ("LEFTPADDING", (1, 0), (1, 0), 6),
                ("TOPPADDING", (0, 0), (-1, -1), 0),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 0),
            ]
        )
    )
    story.append(details)
    story.append(Spacer(1, 12))
    story.append(Paragraph("ROOM-WISE SCOPE & PRICING", styles["SectionLabel"]))
    for room_group in _group_lines_by_room(lines):
        story.append(
            _room_pricing_table(
                room_group=room_group,
                styles=styles,
                currency_prefix=currency_prefix,
            )
        )
        story.append(Spacer(1, 8))
    story.append(Spacer(1, 10))

    sgst_amount, cgst_amount = _split_tax_amount(quotation.get("tax_amount"))
    half_tax_percent = _as_decimal(quotation.get("tax_percent")) / Decimal("2")
    totals = Table(
        [
            [
                Paragraph("SUBTOTAL", styles["TotalsLabel"]),
                _money_paragraph(quotation.get("subtotal"), currency_prefix, styles["TotalsValue"]),
            ],
            [
                Paragraph("DISCOUNT", styles["TotalsLabel"]),
                _money_paragraph(
                    quotation.get("discount_amount"),
                    currency_prefix,
                    styles["TotalsValue"],
                ),
            ],
            [
                Paragraph(
                    f"SGST ({_percent_text(half_tax_percent)}%)",
                    styles["TotalsLabel"],
                ),
                _money_paragraph(sgst_amount, currency_prefix, styles["TotalsValue"]),
            ],
            [
                Paragraph(
                    f"CGST ({_percent_text(half_tax_percent)}%)",
                    styles["TotalsLabel"],
                ),
                _money_paragraph(cgst_amount, currency_prefix, styles["TotalsValue"]),
            ],
            [
                Paragraph("GRAND TOTAL", styles["GrandTotalLabel"]),
                _money_paragraph(
                    quotation.get("total"),
                    currency_prefix,
                    styles["GrandTotalValue"],
                ),
            ],
        ],
        colWidths=[44 * mm, 40 * mm],
        hAlign="RIGHT",
    )
    totals.setStyle(
        TableStyle(
            [
                ("BOX", (0, 0), (-1, -1), 0.5, BORDER_COLOR),
                ("LINEBELOW", (0, 0), (-1, 3), 0.25, BORDER_COLOR),
                ("BACKGROUND", (0, 0), (-1, 3), colors.HexColor("#FBFCFE")),
                ("BACKGROUND", (0, 4), (-1, 4), TABLE_HEADER_COLOR),
                ("ALIGN", (1, 0), (1, -1), "RIGHT"),
                ("LEFTPADDING", (0, 0), (-1, -1), 10),
                ("RIGHTPADDING", (0, 0), (-1, -1), 10),
                ("TOPPADDING", (0, 0), (-1, -1), 6),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
            ]
        )
    )
    story.append(totals)
    story.append(Spacer(1, 10))

    terms_text = (
        _optional_text(quotation.get("terms"))
        or _optional_text(company.get("default_terms"))
        or "NO TERMS SPECIFIED."
    )
    notes_text = (
        _optional_text(quotation.get("notes"))
        or _optional_text(company.get("default_notes"))
        or "NO NOTES SPECIFIED."
    )
    terms_notes = Table(
        [
            [
                [
                    Paragraph("TERMS", styles["SectionLabel"]),
                    Paragraph(
                        _paragraph_text(terms_text, "NO TERMS SPECIFIED."),
                        styles["Muted"],
                    ),
                ],
                [
                    Paragraph("NOTES", styles["SectionLabel"]),
                    Paragraph(
                        _paragraph_text(notes_text, "NO NOTES SPECIFIED."),
                        styles["Muted"],
                    ),
                ],
            ]
        ],
        colWidths=[78 * mm, 78 * mm],
    )
    terms_notes.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, -1), SOFT_BG_COLOR),
                ("BOX", (0, 0), (-1, -1), 0.5, colors.HexColor("#E4D8C8")),
                ("INNERGRID", (0, 0), (-1, -1), 0.35, colors.HexColor("#E4D8C8")),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("LEFTPADDING", (0, 0), (-1, -1), 10),
                ("RIGHTPADDING", (0, 0), (-1, -1), 10),
                ("TOPPADDING", (0, 0), (-1, -1), 10),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 10),
            ]
        )
    )
    story.append(terms_notes)
    story.append(Spacer(1, 12))

    payment_details = _payment_details_block(company=company, qr_code=upi_qr, styles=styles)
    if payment_details is not None:
        story.append(KeepTogether(payment_details))
        story.append(Spacer(1, 12))

    signature_rows: list[list[Any]] = [
        [Paragraph("AUTHORIZED SIGNATURE", styles["Signature"])],
    ]
    if seal is not None:
        signature_rows.extend([[Spacer(1, 6)], [seal], [Spacer(1, 6)]])
    else:
        signature_rows.append([Spacer(1, 18)])
    signature_rows.append([Paragraph(f"FOR {escape(company_name)}", styles["Signature"])])
    signature_block = Table(signature_rows, colWidths=[72 * mm], hAlign="CENTER")
    signature_block.setStyle(
        TableStyle(
            [
                ("ALIGN", (0, 0), (-1, -1), "CENTER"),
                ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                ("LEFTPADDING", (0, 0), (-1, -1), 0),
                ("RIGHTPADDING", (0, 0), (-1, -1), 0),
                ("TOPPADDING", (0, 0), (-1, -1), 1),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 1),
            ]
        )
    )

    signature = Table(
        [
            [
                Paragraph(
                    "WE LOOK FORWARD TO CRAFTING A REFINED INTERIOR EXPERIENCE FOR YOUR SPACE.",
                    styles["Muted"],
                ),
                "",
                signature_block,
            ],
        ],
        colWidths=[77.5 * mm, 1 * mm, 77.5 * mm],
    )
    signature.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#FBFCFE")),
                ("BOX", (0, 0), (-1, -1), 0.5, BORDER_COLOR),
                ("BACKGROUND", (1, 0), (1, 0), ACCENT_COLOR),
                ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                ("LEFTPADDING", (0, 0), (-1, -1), 10),
                ("RIGHTPADDING", (0, 0), (-1, -1), 10),
                ("LEFTPADDING", (1, 0), (1, 0), 0),
                ("RIGHTPADDING", (1, 0), (1, 0), 0),
                ("TOPPADDING", (0, 0), (-1, -1), 8),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 8),
            ]
        )
    )
    story.append(KeepTogether(signature))

    try:
        footer_config = {
            "page_width": A4[0],
            "left_margin": doc.leftMargin,
            "right_margin": doc.rightMargin,
            "company_name": company_name,
            "footer_address": footer_address,
            "footer_contact": footer_contact,
        }
        doc.build(
            story,
            canvasmaker=lambda *args, **kwargs: _LastPageFooterCanvas(
                *args,
                footer_config=footer_config,
                **kwargs,
            ),
        )
    finally:
        if logo_temp_path is not None:
            logo_temp_path.unlink(missing_ok=True)
        if seal_temp_path is not None:
            seal_temp_path.unlink(missing_ok=True)
        if upi_qr_temp_path is not None:
            upi_qr_temp_path.unlink(missing_ok=True)
    return pdf_path, pdf_url
