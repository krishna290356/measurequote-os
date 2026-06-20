import {
  Calculator,
  ClipboardList,
  DoorOpen,
  FileText,
  FolderKanban,
  LayoutDashboard,
  Ruler,
  Settings,
  UsersRound,
} from "lucide-react";

export const navigationItems = [
  { title: "Dashboard", href: "/", icon: LayoutDashboard },
  { title: "Clients", href: "/clients", icon: UsersRound },
  { title: "Projects", href: "/projects", icon: FolderKanban },
  { title: "Rooms", href: "/rooms", icon: DoorOpen },
  { title: "Measurements", href: "/measurements", icon: Ruler },
  { title: "BOQ", href: "/boq", icon: ClipboardList },
  { title: "Quotations", href: "/quotations", icon: FileText },
  { title: "Settings", href: "/settings", icon: Settings },
];

export const dashboardStats = [
  { label: "Active projects", value: "12", hint: "4 in measurement" },
  { label: "Open quotations", value: "8", hint: "INR 24.8L pipeline" },
  { label: "BOQs generated", value: "31", hint: "This quarter" },
  { label: "Pending PDFs", value: "3", hint: "Ready to export" },
];

export const clients = [
  { name: "John Doe", phone: "+91 98765 43210", email: "john@example.com", projects: 2 },
  { name: "Aarav Mehta", phone: "+91 99887 76655", email: "aarav@example.com", projects: 1 },
  { name: "Neha Kapoor", phone: "+91 91234 56780", email: "neha@example.com", projects: 3 },
];

export const projects = [
  { name: "2BHK Apartment", client: "John Doe", status: "Measuring", area: "1,250 sqft" },
  { name: "Villa Kitchen Remodel", client: "Aarav Mehta", status: "Quoted", area: "480 sqft" },
  { name: "Boutique Office Fit-out", client: "Neha Kapoor", status: "Draft", area: "2,100 sqft" },
];

export const measurements = [
  { room: "Living Room", item: "Wall paneling", unit: "sqft", quantity: "286.40" },
  { room: "Kitchen", item: "Base cabinets", unit: "rft", quantity: "18.00" },
  { room: "Master Bedroom", item: "Wardrobe shutters", unit: "sqft", quantity: "142.75" },
];

export const boqItems = [
  { description: "Wall paneling with laminate finish", unit: "sqft", quantity: "286.40", rate: "850" },
  { description: "Kitchen base cabinet carcass", unit: "rft", quantity: "18.00", rate: "4,500" },
  { description: "Wardrobe shutters and hardware", unit: "sqft", quantity: "142.75", rate: "1,250" },
];

export const quotations = [
  { number: "MQ-2026-0001", project: "2BHK Apartment", status: "Draft", total: "INR 8,42,000" },
  { number: "MQ-2026-0002", project: "Villa Kitchen Remodel", status: "Sent", total: "INR 5,10,000" },
  { number: "MQ-2026-0003", project: "Boutique Office Fit-out", status: "Draft", total: "INR 14,75,000" },
];

export const workflowSteps = [
  { title: "Measure", description: "Capture room-wise interior measurements." },
  { title: "BOQ", description: "Convert final quantities into billable scope." },
  { title: "Quote", description: "Add rates, taxes, terms, and send PDFs." },
];

export const quickActions = [
  { label: "New client", icon: UsersRound },
  { label: "New project", icon: FolderKanban },
  { label: "Start measurement", icon: Calculator },
];
