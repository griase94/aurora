/**
 * The SideNav's own timers: how long the pointer rests on a rail item before
 * its flyout opens, and how long after it leaves both the item and the
 * flyout before the flyout closes. Timers, not motion (C-MOTION-1).
 */

/** A rail flyout opens after the pointer rests this long on its item. */
export const FLYOUT_OPEN_DELAY_MS = 150;

/** A rail flyout closes this long after the pointer has left its item and the flyout. */
export const FLYOUT_CLOSE_DELAY_MS = 300;
