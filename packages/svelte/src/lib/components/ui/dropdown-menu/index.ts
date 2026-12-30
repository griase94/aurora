import type { ComponentProps } from "svelte";
import Root from "./dropdown-menu.svelte";
import CheckboxItem, {
  type DropdownMenuCheckboxItemProps,
} from "./dropdown-menu-checkbox-item.svelte";
import Content, {
  type DropdownMenuPresentation,
} from "./dropdown-menu-content.svelte";
import Group, {
  type DropdownMenuGroupProps,
} from "./dropdown-menu-group.svelte";
import Item from "./dropdown-menu-item.svelte";
import Label from "./dropdown-menu-label.svelte";
import RadioGroup from "./dropdown-menu-radio-group.svelte";
import RadioItem from "./dropdown-menu-radio-item.svelte";
import Separator from "./dropdown-menu-separator.svelte";
import Trigger from "./dropdown-menu-trigger.svelte";
import Portal from "./dropdown-menu-portal.svelte";

export {
  CheckboxItem,
  Content,
  Group,
  Portal,
  Root as DropdownMenu,
  CheckboxItem as DropdownMenuCheckboxItem,
  Content as DropdownMenuContent,
  Group as DropdownMenuGroup,
  Portal as DropdownMenuPortal,
  Item as DropdownMenuItem,
  Label as DropdownMenuLabel,
  RadioGroup as DropdownMenuRadioGroup,
  RadioItem as DropdownMenuRadioItem,
  Separator as DropdownMenuSeparator,
  Trigger as DropdownMenuTrigger,
  Item,
  Label,
  RadioGroup,
  RadioItem,
  Root,
  Separator,
  Trigger,
};

export type {
  DropdownMenuCheckboxItemProps,
  DropdownMenuGroupProps,
  DropdownMenuPresentation,
};
export type DropdownMenuProps = ComponentProps<typeof Root>;
export type DropdownMenuContentProps = ComponentProps<typeof Content>;
export type DropdownMenuPortalProps = ComponentProps<typeof Portal>;
export type DropdownMenuItemProps = ComponentProps<typeof Item>;
export type DropdownMenuLabelProps = ComponentProps<typeof Label>;
export type DropdownMenuRadioGroupProps = ComponentProps<typeof RadioGroup>;
export type DropdownMenuRadioItemProps = ComponentProps<typeof RadioItem>;
export type DropdownMenuSeparatorProps = ComponentProps<typeof Separator>;
export type DropdownMenuTriggerProps = ComponentProps<typeof Trigger>;
