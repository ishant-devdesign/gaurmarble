import type { ReactNode } from "react";
import {
  Leaf,
  Palette,
  Ruler,
  Layers,
  Droplet,
  HelpCircle,
  CheckCircle2,
  Box,
  Gem,
  Shapes,
  Grid,
  LayoutGrid,
  Tag,
  Tags,
  Factory,
  Mountain,
  Flame,
  Snowflake,
  Waves,
  Sparkles,
  ShieldCheck,
  ShieldAlert,
  CircleDot,
  Square,
  Hexagon,
  Triangle,
  PenTool,
  Brush,
  Pipette,
  Scissors,
  Hammer,
  Wrench,
  Cog,
  Settings,
  SlidersHorizontal,
  Filter,
  Search,
  Star,
  Heart,
  Eye,
  Lock,
  Unlock,
} from "lucide-react";

/**
 * Tag Group Icon Map
 */
const TAG_GROUP_ICONS: Record<string, ReactNode> = {
  leaf: <Leaf size={20} />,
  palette: <Palette size={20} />,
  ruler: <Ruler size={20} />,
  layers: <Layers size={20} />,
  droplet: <Droplet size={20} />,
  status: <CheckCircle2 size={20} />,

  gem: <Gem size={20} />,
  box: <Box size={20} />,
  mountain: <Mountain size={20} />,
  factory: <Factory size={20} />,
  flame: <Flame size={20} />,
  snowflake: <Snowflake size={20} />,
  waves: <Waves size={20} />,

  shapes: <Shapes size={20} />,
  grid: <Grid size={20} />,
  layout: <LayoutGrid size={20} />,
  circle: <CircleDot size={20} />,
  square: <Square size={20} />,
  hexagon: <Hexagon size={20} />,
  triangle: <Triangle size={20} />,

  tag: <Tag size={20} />,
  tags: <Tags size={20} />,
  filter: <Filter size={20} />,
  search: <Search size={20} />,

  pen: <PenTool size={20} />,
  brush: <Brush size={20} />,
  pipette: <Pipette size={20} />,
  scissors: <Scissors size={20} />,
  hammer: <Hammer size={20} />,
  wrench: <Wrench size={20} />,
  settings: <Settings size={20} />,
  cog: <Cog size={20} />,
  sliders: <SlidersHorizontal size={20} />,

  shield_ok: <ShieldCheck size={20} />,
  shield_warn: <ShieldAlert size={20} />,
  star: <Star size={20} />,
  heart: <Heart size={20} />,
  eye: <Eye size={20} />,
  lock: <Lock size={20} />,
  unlock: <Unlock size={20} />,

  sparkles: <Sparkles size={20} />,
};

/** ✅ NEW: export keys for UI */
export const TAG_GROUP_ICON_KEYS = Object.keys(TAG_GROUP_ICONS);

/**
 * Safe accessor
 */
export function getTagGroupIcon(iconKey: string): ReactNode {
  return TAG_GROUP_ICONS[iconKey] ?? <HelpCircle size={20} />;
}
