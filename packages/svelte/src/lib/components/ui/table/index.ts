/**
 * `@aurora/svelte/table`: the presentational Table family, a native table
 * written by hand (a matrix, a permission grid, figures). It holds no data
 * model: the caller renders the rows.
 *
 *   import * as Table from "@aurora/svelte/table";
 *   <Table.Root aria-label="Staff"> <Table.Header> … </Table.Root>
 */
import Root, { type TableProps } from "./Table.svelte";
import Caption, { type TableCaptionProps } from "./TableCaption.svelte";
import Header, { type TableHeaderProps } from "./TableHeader.svelte";
import Body, { type TableBodyProps } from "./TableBody.svelte";
import Footer, { type TableFooterProps } from "./TableFooter.svelte";
import Row, { type TableRowProps } from "./TableRow.svelte";
import Head, { type TableHeadProps } from "./TableHead.svelte";
import Cell, { type TableCellProps } from "./TableCell.svelte";
import RowHeader, { type TableRowHeaderProps } from "./TableRowHeader.svelte";

export {
  Root,
  Caption,
  Header,
  Body,
  Footer,
  Row,
  Head,
  Cell,
  RowHeader,
  //
  Root as Table,
  Caption as TableCaption,
  Header as TableHeader,
  Body as TableBody,
  Footer as TableFooter,
  Row as TableRow,
  Head as TableHead,
  Cell as TableCell,
  RowHeader as TableRowHeader,
};

/** The root's props under the family's part name. */
export type TableRootProps<C extends string = string> = TableProps<C>;

export type {
  TableProps,
  TableCaptionProps,
  TableHeaderProps,
  TableBodyProps,
  TableFooterProps,
  TableRowProps,
  TableHeadProps,
  TableCellProps,
  TableRowHeaderProps,
};
/** The parts' props under their short names, for `Table.Cell` and the like. */
export type {
  TableCaptionProps as CaptionProps,
  TableRowProps as RowProps,
  TableHeadProps as HeadProps,
  TableCellProps as CellProps,
  TableRowHeaderProps as RowHeaderProps,
};
export type { TableMessages } from "./messages.js";
export type {
  SortDirection,
  TableAlign,
  TableBodyState,
  TableCaptionSide,
  TableColumnFacts,
  TableFooterScope,
  TableJustify,
  TablePin,
  TableRowHover,
  TableRowTone,
  TableRowUse,
  TableSort,
  TableVariant,
  TableWrap,
} from "./types.js";
