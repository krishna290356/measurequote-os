from datetime import date, datetime
from decimal import Decimal
from html import escape
from pathlib import Path
import re
from tempfile import NamedTemporaryFile
from typing import Any
from urllib.parse import urlparse
from urllib.request import Request, urlopen

from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_RIGHT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import (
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
ACCENT_COLOR = colors.HexColor("#B78A55")
INK_COLOR = colors.HexColor("#111827")
MUTED_COLOR = colors.HexColor("#64748B")
BORDER_COLOR = colors.HexColor("#D7DEE8")
SOFT_BG_COLOR = colors.HexColor("#F7F4EF")
TABLE_HEADER_COLOR = colors.HexColor("#1F2937")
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


def _currency_format(value: Any, prefix: str) -> str:
    return f"{prefix}{_as_decimal(value):,.2f}"


def _quantity(value: Any) -> str:
    return f"{_as_decimal(value):,.3f}"


def _text(value: Any, fallback: str = "-") -> str:
    if value is None:
        return fallback
    text = str(value).strip()
    return text if text else fallback


def _paragraph_text(value: Any, fallback: str = "-") -> str:
    return escape(_text(value, fallback)).replace("\n", "<br/>")


def _date_text(value: Any) -> str:
    if isinstance(value, datetime | date):
        return value.strftime("%d %b %Y")
    return _text(value)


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
        "DocumentTitle": ParagraphStyle(
            name="DocumentTitle",
            parent=sample_styles["Normal"],
            fontName="Helvetica-Bold",
            fontSize=15,
            leading=18,
            textColor=colors.white,
            alignment=TA_CENTER,
            spaceAfter=4,
        ),
        "QuoteMeta": ParagraphStyle(
            name="QuoteMeta",
            parent=sample_styles["Normal"],
            fontSize=8.5,
            leading=11,
            textColor=colors.HexColor("#E5E7EB"),
            alignment=TA_RIGHT,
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
        "SectionLabel": ParagraphStyle(
            name="SectionLabel",
            parent=sample_styles["Normal"],
            fontName="Helvetica-Bold",
            fontSize=8,
            leading=10,
            textColor=ACCENT_COLOR,
            spaceAfter=5,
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
        f"<font color='#64748B'>{escape(label)}</font><br/>"
        f"<b>{_paragraph_text(value, fallback)}</b>"
    )
    return Paragraph(field_text, styles["Body"])


def _draw_page_footer(
    canvas: Any,
    doc: SimpleDocTemplate,
    company_name: str,
    contact_text: str,
) -> None:
    canvas.saveState()
    page_width, _ = A4
    footer_y = 8 * mm
    canvas.setStrokeColor(BORDER_COLOR)
    canvas.setLineWidth(0.35)
    canvas.line(
        doc.leftMargin,
        footer_y + 6 * mm,
        page_width - doc.rightMargin,
        footer_y + 6 * mm,
    )
    canvas.setFillColor(INK_COLOR)
    canvas.setFont("Helvetica-Bold", 8.5)
    canvas.drawString(doc.leftMargin, footer_y + 3 * mm, f"Thank you for choosing {company_name}")
    canvas.setFillColor(MUTED_COLOR)
    canvas.setFont("Helvetica", 7.5)
    canvas.drawRightString(page_width - doc.rightMargin, footer_y + 3 * mm, contact_text)
    canvas.drawCentredString(page_width / 2, footer_y - 1 * mm, f"Page {doc.page}")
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


def _download_logo_to_temp_file(logo_url: Any) -> Path | None:
    url = _text(logo_url, "")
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
        topMargin=12 * mm,
        bottomMargin=17 * mm,
        title=f"Quotation {quotation['quotation_number']}",
    )

    story: list[Any] = []
    company_name = _text(company.get("legal_name") or company.get("name"), "Company")
    company_contact = [
        _text(company.get("address"), ""),
        " | ".join(
            part
            for part in [
                _text(company.get("phone"), ""),
                _text(company.get("email"), ""),
            ]
            if part
        ),
    ]
    contact_text = " | ".join(part for part in company_contact if part) or "MeasureQuote OS"
    logo, logo_temp_path = _logo_image(company["logo_url"] if "logo_url" in company else None)
    company_block: list[Any] = []
    if logo is not None:
        company_block.extend([logo, Spacer(1, 4)])
    company_block.extend(
        [
            Paragraph(escape(company_name), styles["CompanyName"]),
            Paragraph(
                _paragraph_text("\n".join(part for part in company_contact if part), ""),
                styles["Muted"],
            ),
        ]
    )
    quote_block = [
        Paragraph("QUOTATION", styles["DocumentTitle"]),
        Paragraph(
            f"<b>No</b>: {escape(_text(quotation.get('quotation_number')))}",
            styles["QuoteMeta"],
        ),
        Paragraph(
            f"<b>Date</b>: {escape(_date_text(quotation.get('created_at')))}",
            styles["QuoteMeta"],
        ),
        Paragraph(f"<b>Version</b>: {escape(str(quotation.get('version')))}", styles["QuoteMeta"]),
    ]
    quote_card = Table([[quote_block]], colWidths=[50 * mm])
    quote_card.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, -1), TABLE_HEADER_COLOR),
                ("BOX", (0, 0), (-1, -1), 0.6, TABLE_HEADER_COLOR),
                ("LEFTPADDING", (0, 0), (-1, -1), 9),
                ("RIGHTPADDING", (0, 0), (-1, -1), 9),
                ("TOPPADDING", (0, 0), (-1, -1), 8),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 8),
            ]
        )
    )
    header = Table([[company_block, quote_card]], colWidths=[112 * mm, 50 * mm])
    header.setStyle(
        TableStyle(
            [
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 8),
            ]
        )
    )
    story.append(header)
    story.append(
        Table(
            [[""]],
            colWidths=[162 * mm],
            style=TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, -1), ACCENT_COLOR),
                    ("LINEBELOW", (0, 0), (-1, -1), 1.4, ACCENT_COLOR),
                    ("TOPPADDING", (0, 0), (-1, -1), 0),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 0),
                ]
            ),
        )
    )
    story.append(Spacer(1, 8))

    client = client or {}
    client_card = [
        Paragraph("CLIENT DETAILS", styles["SectionLabel"]),
        _field("Client", client.get("name"), styles, "Client"),
        _field("Phone", client.get("phone"), styles, ""),
        _field("Email", client.get("email"), styles, ""),
        _field("Billing Address", client.get("billing_address"), styles, ""),
    ]
    project_card = [
        Paragraph("PROJECT DETAILS", styles["SectionLabel"]),
        _field("Project", project.get("name"), styles, "Project"),
        _field("Type", project.get("project_type"), styles, ""),
        _field("Site Address", project.get("site_address"), styles, ""),
    ]
    details = Table(
        [[client_card, project_card]],
        colWidths=[78 * mm, 78 * mm],
    )
    details.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#FBFCFE")),
                ("BOX", (0, 0), (-1, -1), 0.5, BORDER_COLOR),
                ("INNERGRID", (0, 0), (-1, -1), 0.35, BORDER_COLOR),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("LEFTPADDING", (0, 0), (-1, -1), 10),
                ("RIGHTPADDING", (0, 0), (-1, -1), 10),
                ("TOPPADDING", (0, 0), (-1, -1), 8),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 8),
            ]
        )
    )
    story.append(details)
    story.append(Spacer(1, 12))
    story.append(Paragraph("SCOPE & PRICING", styles["SectionLabel"]))

    item_rows: list[list[Any]] = [
        [
            Paragraph("#", styles["TableHeader"]),
            Paragraph("Description", styles["TableHeader"]),
            Paragraph("Qty", styles["TableHeader"]),
            Paragraph("Unit", styles["TableHeader"]),
            Paragraph("Rate", styles["TableHeader"]),
            Paragraph("Amount", styles["TableHeader"]),
        ]
    ]
    for serial_number, line in enumerate(lines, start=1):
        item_rows.append(
            [
                Paragraph(str(serial_number), styles["TableBody"]),
                Paragraph(_paragraph_text(line.get("description")), styles["TableBody"]),
                Paragraph(_quantity(line.get("quantity")), styles["TableRight"]),
                Paragraph(escape(_text(line.get("unit"))), styles["TableBody"]),
                _money_paragraph(line.get("rate"), currency_prefix, styles["TableRight"]),
                _money_paragraph(line.get("amount"), currency_prefix, styles["TableRight"]),
            ]
        )

    if len(item_rows) == 1:
        item_rows.append(
            [
                "",
                Paragraph("No line items.", styles["TableBody"]),
                "",
                "",
                "",
                "",
            ]
        )

    line_table = Table(
        item_rows,
        colWidths=[10 * mm, 68 * mm, 22 * mm, 17 * mm, 23 * mm, 28 * mm],
        repeatRows=1,
    )
    line_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), TABLE_HEADER_COLOR),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("LINEBELOW", (0, 0), (-1, 0), 1, ACCENT_COLOR),
                ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#FAFAFA")]),
                ("GRID", (0, 0), (-1, -1), 0.25, BORDER_COLOR),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("ALIGN", (0, 1), (0, -1), "CENTER"),
                ("ALIGN", (2, 1), (2, -1), "RIGHT"),
                ("ALIGN", (4, 1), (5, -1), "RIGHT"),
                ("LEFTPADDING", (0, 0), (-1, -1), 6),
                ("RIGHTPADDING", (0, 0), (-1, -1), 6),
                ("TOPPADDING", (0, 0), (-1, -1), 6),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
            ]
        )
    )
    story.append(line_table)
    story.append(Spacer(1, 10))

    totals = Table(
        [
            [
                Paragraph("Subtotal", styles["TotalsLabel"]),
                _money_paragraph(quotation.get("subtotal"), currency_prefix, styles["TotalsValue"]),
            ],
            [
                Paragraph("Discount", styles["TotalsLabel"]),
                _money_paragraph(
                    quotation.get("discount_amount"),
                    currency_prefix,
                    styles["TotalsValue"],
                ),
            ],
            [
                Paragraph(
                    f"Tax ({_quantity(quotation.get('tax_percent')).rstrip('0').rstrip('.')}%)",
                    styles["TotalsLabel"],
                ),
                _money_paragraph(
                    quotation.get("tax_amount"),
                    currency_prefix,
                    styles["TotalsValue"],
                ),
            ],
            [
                Paragraph("Grand Total", styles["GrandTotalLabel"]),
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
                ("LINEBELOW", (0, 0), (-1, 2), 0.25, BORDER_COLOR),
                ("BACKGROUND", (0, 0), (-1, 2), colors.HexColor("#FBFCFE")),
                ("BACKGROUND", (0, 3), (-1, 3), TABLE_HEADER_COLOR),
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

    terms_notes = Table(
        [
            [
                [
                    Paragraph("TERMS", styles["SectionLabel"]),
                    Paragraph(
                        _paragraph_text(quotation.get("terms"), "No terms specified."),
                        styles["Muted"],
                    ),
                ],
                [
                    Paragraph("NOTES", styles["SectionLabel"]),
                    Paragraph(
                        _paragraph_text(quotation.get("notes"), "No notes specified."),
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

    signature = Table(
        [
            [
                Paragraph(
                    "We look forward to crafting a refined interior experience for your space.",
                    styles["Muted"],
                ),
                [
                    Spacer(1, 10),
                    Paragraph("Authorized Signature", styles["Signature"]),
                    Paragraph(f"For {escape(company_name)}", styles["Muted"]),
                ],
            ],
        ],
        colWidths=[88 * mm, 68 * mm],
    )
    signature.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#FBFCFE")),
                ("BOX", (0, 0), (-1, -1), 0.5, BORDER_COLOR),
                ("LINEABOVE", (1, 0), (1, 0), 1, ACCENT_COLOR),
                ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                ("LEFTPADDING", (0, 0), (-1, -1), 10),
                ("RIGHTPADDING", (0, 0), (-1, -1), 10),
                ("TOPPADDING", (0, 0), (-1, -1), 8),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 8),
            ]
        )
    )
    story.append(KeepTogether(signature))

    try:
        doc.build(
            story,
            onFirstPage=lambda canvas, document: _draw_page_footer(
                canvas, document, company_name, contact_text
            ),
            onLaterPages=lambda canvas, document: _draw_page_footer(
                canvas, document, company_name, contact_text
            ),
        )
    finally:
        if logo_temp_path is not None:
            logo_temp_path.unlink(missing_ok=True)
    return pdf_path, pdf_url
