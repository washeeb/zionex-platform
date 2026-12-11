// The ZionEX back office's look and building blocks, shared by every ZionEX product, each in its own variation.
export { variation, type Artwork as ArtworkSet, type Variation } from './variation.js'
export { themes, brandRamp, contrast, onColor, menuShade, MIN_CONTRAST, MIN_CONTROL_CONTRAST } from './theme.js'
export { setBase, href, navigate, linkClick, usePath, currentPath } from './nav.js'
export { confirmLeave, hasUnsaved, requestDone, saveAsked, setLeaveGuard } from './unsaved.js'
export { trackInput, inputAge, watchIdle } from './idle.js'
export { calculate } from './calc.js'
export { CONNECTION, BUSY, reached, missed, stalled, busy, type ConnectionNotice } from './connection.js'
export { setRecentKey, rememberPage, recentPages, isFavourite, type Page } from './recent.js'
export { flatMenu, findPages, tabOf, labelOf, type Menu, type MenuTab, type MenuSection, type MenuGroup, type MenuItem, type FoundPage } from './menu.js'
export { Artwork, ProductLogo, Loader, AreaIcon, areaIcon } from './Artwork.js'
export { ZionexProvider, AuthFrame, useDark, TOASTER, type Appearance } from './Provider.js'
export { Shell, type ShellProps } from './shell/Shell.js'
export { Search, type SearchResult, type SearchAction } from './shell/Search.js'
export { AreaPanel, CreateMenu, RecentMenu, FavouritesMenu, UserMenu, type Look } from './shell/Menus.js'
export { Calculator, Bell, LeaveDialog, ReportProblem, ConnectionNotices, type BellSource, type Notification } from './shell/Tools.js'
export {
  Page as PageBody, PageHead, Card, Figures, DataTable, Pager, FilterPanel, ExportMenu, SaveBar, useLoad, download, fileName, edgeBottom, edgeTop,
  PDF_ROWS, type Column,
} from './page/Page.js'
export {
  PortalBoard, Tiles, Reminders, greeting, normalize, standardLayout, move, nudge, column, withCols,
  type PortalLayout, type Placed, type Tile, type PanelDef, type Reminder,
} from './portal/Portal.js'
export * as words from './words.js'
