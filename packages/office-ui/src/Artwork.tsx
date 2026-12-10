import { createElement, type CSSProperties } from 'react'
import {
  AddRegular, AlertRegular, BoxRegular, BuildingMultipleRegular, BuildingRegular, BuildingShopRegular, CalendarLtrRegular, CartRegular,
  DataTrendingRegular, GridRegular, HeartRegular, HomeRegular, KeyRegular, MailRegular, MoneyRegular, OrganizationRegular, PeopleCommunityRegular,
  PeopleRegular, PeopleTeamRegular, SettingsRegular, ShieldCheckmarkRegular, ShoppingBagRegular, TaskListSquareLtrRegular, VideoRegular,
  type FluentIcon,
} from '@fluentui/react-icons'
import type { Variation } from './variation.js'

/**
 * The product's artwork, drawn inline from the tokens package (no files to host, and the cross or modules take the
 * page's colours). `label` names it for screen readers; leave it out when a name is written beside it.
 */
export function Artwork({ svg, height, label, className, style }: { svg: string; height: number; label?: string; className?: string; style?: CSSProperties }) {
  return (
    <span className={['zx-art', className].filter(Boolean).join(' ')} style={{ height, ...style }} role={label ? 'img' : undefined}
      aria-label={label} aria-hidden={label ? undefined : true} dangerouslySetInnerHTML={{ __html: svg.replace(/\s(role|aria-label)="[^"]*"/g, '') }} />
  )
}

/** The product's lettermark (the modules and ZionEX) with its own name beside it: "ZionEX Zoe". */
export function ProductLogo({ variation, dark, height = 28, className }: { variation: Variation; dark: boolean; height?: number; className?: string }) {
  return (
    <span className={['zx-product-logo', className].filter(Boolean).join(' ')} role="img" aria-label={variation.name} style={{ fontSize: height * 0.62 }}>
      <Artwork svg={dark ? variation.artwork.logoDark : variation.artwork.logo} height={height} />
      {variation.short !== 'Suite' && <span className="zx-product-short">{variation.short}</span>}
    </span>
  )
}

/** The product's loader: the modules coming together (with the product's sign), still for people who ask for less motion. */
export function Loader({ variation, size = 48, label = 'Loading' }: { variation: Variation; size?: number; label?: string }) {
  return (
    <span className="zx-loader-wrap" role="status" aria-label={label}>
      <Artwork svg={variation.artwork.loader.replace(/width="48" height="48"/, `width="${size}" height="${size}"`)} height={size} />
    </span>
  )
}

/**
 * Icons for the menu areas. Products name an area's icon in their menu (`icon: 'places'`); an area without one is found
 * by its label, and anything else takes the grid.
 */
const ICONS: Record<string, FluentIcon> = {
  home: HomeRegular, todo: TaskListSquareLtrRegular, 'to-do': TaskListSquareLtrRegular, create: AddRegular,
  insights: DataTrendingRegular, reports: DataTrendingRegular, sales: CartRegular, purchasing: ShoppingBagRegular, stock: BoxRegular,
  finance: MoneyRegular, giving: MoneyRegular, people: PeopleRegular, staff: PeopleRegular, members: PeopleCommunityRegular,
  setup: SettingsRegular, settings: SettingsRegular, more: GridRegular, structure: BuildingMultipleRegular, places: BuildingMultipleRegular,
  church: BuildingRegular, departments: OrganizationRegular, groups: PeopleTeamRegular, events: CalendarLtrRegular, messages: MailRegular,
  care: HeartRegular, media: VideoRegular, licence: KeyRegular, security: ShieldCheckmarkRegular, audit: ShieldCheckmarkRegular,
  alerts: AlertRegular, shop: BuildingShopRegular,
}

export function areaIcon(key: string): FluentIcon {
  return ICONS[key.toLowerCase()] ?? GridRegular
}

/** The icon of a menu area, as a component. */
export function AreaIcon({ icon, label, className }: { icon?: string; label: string; className?: string }) {
  return createElement(areaIcon(icon ?? label), { className, 'aria-hidden': true })
}
