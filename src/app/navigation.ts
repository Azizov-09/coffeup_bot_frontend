import {
  ChartNoAxesCombined,
  ChefHat,
  Coffee,
  CreditCard,
  Gift,
  Layers,
  LayoutDashboard,
  MapPin,
  Megaphone,
  MessagesSquare,
  Network,
  Settings,
  ShoppingBag,
  SlidersHorizontal,
  TicketPercent,
  Truck,
  UserRound,
  UserRoundCog,
  Users,
} from 'lucide-react';
import type { StaffRole } from '../lib/labels';

const admin: StaffRole[] = ['ADMIN'];
const office: StaffRole[] = ['ADMIN', 'OPERATOR'];

export interface NavItem {
  path: string;
  label: string;
  icon: typeof Coffee;
  roles: StaffRole[];
  group: string;
}

export const navigation: NavItem[] = [
  { path: '/', label: 'Bosh sahifa', icon: LayoutDashboard, roles: office, group: 'ASOSIY' },
  { path: '/buyurtmalar', label: 'Buyurtmalar', icon: ShoppingBag, roles: admin, group: 'ASOSIY' },
  {
    path: '/yangi-buyurtmalar',
    label: 'Yangi buyurtmalar',
    icon: ShoppingBag,
    roles: ['OPERATOR', 'WAITER'],
    group: 'ASOSIY',
  },
  {
    path: '/faol-buyurtmalar',
    label: 'Faol buyurtmalar',
    icon: ShoppingBag,
    roles: ['OPERATOR', 'WAITER'],
    group: 'ASOSIY',
  },
  {
    path: '/oshxona',
    label: 'Tayyorlash oynasi',
    icon: ChefHat,
    roles: ['BARISTA'],
    group: 'ASOSIY',
  },
  { path: '/mahsulotlar', label: 'Mahsulotlar', icon: Coffee, roles: admin, group: 'KATALOG' },
  { path: '/kategoriyalar', label: 'Kategoriyalar', icon: Layers, roles: admin, group: 'KATALOG' },
  {
    path: '/qoshimchalar',
    label: "Qo'shimchalar",
    icon: SlidersHorizontal,
    roles: admin,
    group: 'KATALOG',
  },
  { path: '/filiallar', label: 'Filiallar', icon: MapPin, roles: admin, group: 'BOSHQARUV' },
  { path: '/mijozlar', label: 'Mijozlar', icon: Users, roles: ['ADMIN', 'OPERATOR', 'WAITER'], group: 'BOSHQARUV' },
  { path: '/xodimlar', label: 'Xodimlar', icon: UserRoundCog, roles: admin, group: 'BOSHQARUV' },
  {
    path: '/tolovlar',
    label: "To'lovlar va cheklar",
    icon: CreditCard,
    roles: office,
    group: 'BOSHQARUV',
  },
  {
    path: '/yetkazib-berish',
    label: 'Yetkazib berish',
    icon: Truck,
    roles: ['OPERATOR', 'WAITER'],
    group: 'BOSHQARUV',
  },
  {
    path: '/promo-kodlar',
    label: 'Promo-kodlar',
    icon: TicketPercent,
    roles: admin,
    group: 'MARKETING',
  },
  { path: '/bonuslar', label: 'Bonuslar', icon: Gift, roles: admin, group: 'MARKETING' },
  { path: '/referral', label: 'Referral', icon: Network, roles: admin, group: 'MARKETING' },
  { path: '/aksiyalar', label: 'Aksiyalar', icon: Megaphone, roles: admin, group: 'MARKETING' },
  { path: '/murojaatlar', label: 'Murojaatlar', icon: MessagesSquare, roles: office, group: 'BOSHQARUV' },
  {
    path: '/hisobotlar',
    label: 'Hisobotlar',
    icon: ChartNoAxesCombined,
    roles: admin,
    group: 'TIZIM',
  },
  { path: '/sozlamalar', label: 'Sozlamalar', icon: Settings, roles: admin, group: 'TIZIM' },
  {
    path: '/profil',
    label: 'Mening profilim',
    icon: UserRound,
    roles: ['ADMIN', 'OPERATOR', 'BARISTA', 'WAITER'],
    group: 'TIZIM',
  },
];

export function navigationFor(role: StaffRole): NavItem[] {
  return navigation.filter(item => item.roles.includes(role));
}

export function canAccess(role: StaffRole, path: string): boolean {
  if (path.startsWith('/buyurtmalar/')) {
    return role === 'ADMIN' || role === 'OPERATOR' || role === 'WAITER';
  }
  const match = navigation.find(
    item => item.path === path || (item.path !== '/' && path.startsWith(`${item.path}/`)),
  );
  return !!match && match.roles.includes(role);
}
