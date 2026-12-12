'use client';

import {
  TableCellHeaderPlugin,
  TableCellPlugin,
  TablePlugin,
  TableRowPlugin,
} from '@platejs/table/react';

import {
  TableCellElement,
  TableCellHeaderElement,
  TableElement,
  TableRowElement,
} from '@/components/ui/table-node';

export const TableKit = [
  TablePlugin.withComponent(TableElement),
  TableRowPlugin.withComponent(TableRowElement),
  // The components already map imported colspan/rowspan to React DOM props.
  TableCellPlugin.configure({
    node: { component: TableCellElement, dangerouslyAllowAttributes: [] },
  }),
  TableCellHeaderPlugin.configure({
    node: { component: TableCellHeaderElement, dangerouslyAllowAttributes: [] },
  }),
];
