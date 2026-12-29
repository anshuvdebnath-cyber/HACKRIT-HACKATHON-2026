import {
  Home,
  Compass,
  Table2,
  SlidersHorizontal,
  BookOpen,
  ShieldCheck,
} from 'lucide-react';

export const NAV_ITEMS = [
  { id: 'home', label: 'Overview', shortLabel: 'Home', icon: Home, mobile: true },
  { id: 'map', label: 'Risk Map', shortLabel: 'Map', icon: Compass, mobile: true },
  { id: 'matrix', label: 'Sectors', shortLabel: 'Sectors', icon: Table2, mobile: true },
  { id: 'simulator', label: 'What-If', shortLabel: 'What-If', icon: SlidersHorizontal, mobile: true },
  { id: 'safety', label: 'Safety', shortLabel: 'Safety', icon: BookOpen, mobile: false },
  { id: 'model', label: 'Model Card', shortLabel: 'Model', icon: ShieldCheck, mobile: true },
];
