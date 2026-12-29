import {
  Home,
  Compass,
  Table2,
  SlidersHorizontal,
  BookOpen,
  ShieldCheck,
} from 'lucide-react';

export const NAV_ITEMS = [
  { id: 'home', label: 'Overview', icon: Home, mobile: true },
  { id: 'map', label: 'Risk Map', icon: Compass, mobile: true },
  { id: 'matrix', label: 'Sectors', icon: Table2, mobile: true },
  { id: 'simulator', label: 'What-If', icon: SlidersHorizontal, mobile: true },
  { id: 'safety', label: 'Safety', icon: BookOpen, mobile: false },
  { id: 'model', label: 'Model Card', icon: ShieldCheck, mobile: true },
];
