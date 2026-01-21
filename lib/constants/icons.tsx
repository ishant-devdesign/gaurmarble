import type { ReactNode } from "react";
import {
  Mountain,
  Layers,
  Gem,
  Flame,
  Snowflake,
  Droplet,
  Waves,
  Leaf,
  Square,
  CircleDot,
  Hexagon,
  Triangle,
  Grid,
  Hammer,
  Scissors,
  Ruler,
  PenTool,
  Brush,
  Pipette,
  Wrench,
  Cog,
  Settings,
  SlidersHorizontal,
  Factory,
  Box,
  Truck,
  Warehouse,
  HardHat,
  ShieldCheck,
  ShieldAlert,
  CheckCircle2,
  Star,
  Eye,
  Lock,
  Tag,
  Tags,
  Filter,
  Search,
  HelpCircle,
  Sparkles,
  Palette,
} from "lucide-react";

const TAG_GROUP_ICONS: Record<string, ReactNode> = {
  mountain: <Mountain size={20} />, // quarry / origin
  layers: <Layers size={20} />, // natural stone layers
  gem: <Gem size={20} />, // premium / exotic stone
  flame: <Flame size={20} />, // heat resistance
  snowflake: <Snowflake size={20} />, // cool tone / thermal feel
  droplet: <Droplet size={20} />, // water absorption
  waves: <Waves size={20} />, // texture / flow pattern
  leaf: <Leaf size={20} />, // eco / natural
  square: <Square size={20} />, // tiles
  circle: <CircleDot size={20} />, // round cuts
  hexagon: <Hexagon size={20} />, // decorative tiles
  triangle: <Triangle size={20} />, // design shapes
  grid: <Grid size={20} />, // tile layout
  ruler: <Ruler size={20} />, // thickness / size
  scissors: <Scissors size={20} />, // cutting
  hammer: <Hammer size={20} />, // rough processing
  pen: <PenTool size={20} />, // design markings
  brush: <Brush size={20} />, // brushed finish
  pipette: <Pipette size={20} />, // color tone
  polish: <Sparkles size={20} />, // polished finish
  factory: <Factory size={20} />, // processing plant
  cog: <Cog size={20} />, // machinery
  wrench: <Wrench size={20} />, // maintenance
  settings: <Settings size={20} />, // configuration
  sliders: <SlidersHorizontal size={20} />, // variations
  hardhat: <HardHat size={20} />, // labor / site work
  box: <Box size={20} />, // packaging
  truck: <Truck size={20} />, // transport
  warehouse: <Warehouse size={20} />, // storage
  shield_ok: <ShieldCheck size={20} />, // durability
  shield_warn: <ShieldAlert size={20} />, // care required
  check: <CheckCircle2 size={20} />, // verified quality
  star: <Star size={20} />, // premium grade
  eye: <Eye size={20} />, // appearance
  lock: <Lock size={20} />, // sealed / treated
  tag: <Tag size={20} />,
  tags: <Tags size={20} />,
  filter: <Filter size={20} />,
  search: <Search size={20} />,
  palette: <Palette size={20} />,
};

export const TAG_GROUP_ICON_KEYS = Object.keys(TAG_GROUP_ICONS);

export function getTagGroupIcon(iconKey: string): ReactNode {
  return TAG_GROUP_ICONS[iconKey] ?? <HelpCircle size={20} />;
}
