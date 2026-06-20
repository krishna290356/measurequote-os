import type { MeasurementPayload } from "@/lib/measurement-api";

export type RoomTemplateKey =
  | "living_room"
  | "bedroom"
  | "kitchen"
  | "bathroom"
  | "balcony"
  | "foyer"
  | "dining_area"
  | "wardrobe_area"
  | "tv_unit_area"
  | "false_ceiling_area";

export type RoomTemplate = {
  key: RoomTemplateKey;
  name: string;
  level?: string;
  description: string;
};

export type MeasurementTemplate = {
  key: string;
  item_name: string;
  category: string;
};

export const roomTemplates: RoomTemplate[] = [
  { key: "living_room", name: "Living Room", description: "Main seating and TV zone." },
  { key: "bedroom", name: "Bedroom", description: "Bedroom interior scope." },
  { key: "kitchen", name: "Kitchen", description: "Modular kitchen and finishes." },
  { key: "bathroom", name: "Bathroom", description: "Wet-area cladding and ceiling." },
  { key: "balcony", name: "Balcony", description: "Outdoor/utility finish area." },
  { key: "foyer", name: "Foyer", description: "Entry feature and transition area." },
  { key: "dining_area", name: "Dining Area", description: "Dining wall and ceiling zone." },
  { key: "wardrobe_area", name: "Wardrobe Area", description: "Dedicated wardrobe measurement area." },
  { key: "tv_unit_area", name: "TV Unit Area", description: "TV wall and panel zone." },
  { key: "false_ceiling_area", name: "False Ceiling Area", description: "Dedicated ceiling measurement zone." },
];

export const measurementTemplatesByRoom: Partial<Record<RoomTemplateKey, MeasurementTemplate[]>> = {
  living_room: [
    { key: "false_ceiling", item_name: "False Ceiling", category: "Ceiling" },
    { key: "wall_panel", item_name: "Wall Panel", category: "Wall Paneling" },
    { key: "tv_unit_wall", item_name: "TV Unit Wall", category: "TV Unit" },
    { key: "flooring", item_name: "Flooring", category: "Flooring" },
  ],
  bedroom: [
    { key: "false_ceiling", item_name: "False Ceiling", category: "Ceiling" },
    { key: "wardrobe", item_name: "Wardrobe", category: "Storage" },
    { key: "headboard_wall_panel", item_name: "Headboard Wall Panel", category: "Wall Paneling" },
    { key: "flooring", item_name: "Flooring", category: "Flooring" },
  ],
  kitchen: [
    { key: "modular_kitchen_base_unit", item_name: "Modular Kitchen Base Unit", category: "Kitchen" },
    { key: "modular_kitchen_wall_unit", item_name: "Modular Kitchen Wall Unit", category: "Kitchen" },
    { key: "backsplash", item_name: "Backsplash", category: "Kitchen" },
    { key: "false_ceiling", item_name: "False Ceiling", category: "Ceiling" },
  ],
  bathroom: [
    { key: "wall_cladding", item_name: "Wall Cladding", category: "Cladding" },
    { key: "ceiling", item_name: "Ceiling", category: "Ceiling" },
    { key: "mirror_wall", item_name: "Mirror Wall", category: "Mirror" },
    { key: "flooring", item_name: "Flooring", category: "Flooring" },
  ],
  balcony: [
    { key: "ceiling", item_name: "Ceiling", category: "Ceiling" },
    { key: "wall_panel", item_name: "Wall Panel", category: "Wall Paneling" },
    { key: "flooring", item_name: "Flooring", category: "Flooring" },
  ],
};

export function measurementTemplateToPayload(template: MeasurementTemplate): MeasurementPayload {
  return {
    item_name: template.item_name,
    category: template.category,
    input_unit: "ft",
    output_unit: "sqft",
    calculation_type: "area_length_width",
    length: null,
    width: null,
    height: null,
    quantity: "1",
    nos: "1",
    wastage_percent: "0",
    notes: "Created from template",
  };
}

export function inferRoomTemplateKey(roomName: string): RoomTemplateKey | null {
  const normalizedRoomName = roomName.trim().toLowerCase();
  return roomTemplates.find((template) => template.name.toLowerCase() === normalizedRoomName)?.key ?? null;
}

export function getMeasurementTemplates(roomTemplateKey: RoomTemplateKey | null) {
  return roomTemplateKey ? measurementTemplatesByRoom[roomTemplateKey] ?? [] : [];
}
