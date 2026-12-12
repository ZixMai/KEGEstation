import {
  BaseTableCellHeaderPlugin,
  BaseTableCellPlugin,
  BaseTablePlugin,
  BaseTableRowPlugin,
} from '@platejs/table';

import {
  TableCellElementStatic,
  TableCellHeaderElementStatic,
  TableElementStatic,
  TableRowElementStatic,
} from '@/components/ui/table-node-static';

export const BaseTableKit = [
  BaseTablePlugin.withComponent(TableElementStatic),
  BaseTableRowPlugin.withComponent(TableRowElementStatic),
  // The components already map imported colspan/rowspan to React DOM props.
  BaseTableCellPlugin.configure({
    node: { component: TableCellElementStatic, dangerouslyAllowAttributes: [] },
  }),
  BaseTableCellHeaderPlugin.configure({
    node: { component: TableCellHeaderElementStatic, dangerouslyAllowAttributes: [] },
  }),
];
