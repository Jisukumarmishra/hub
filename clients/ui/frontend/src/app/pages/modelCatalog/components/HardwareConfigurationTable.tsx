import * as React from 'react';
import {
  DashboardEmptyTableView,
  TableBase,
  ManageColumnsModal,
  getTableColumnSort,
} from 'mod-arch-shared';
import { Button, Spinner } from '@patternfly/react-core';
import { ColumnsIcon } from '@patternfly/react-icons';
import { InnerScrollContainer } from '@patternfly/react-table';
import { CatalogPerformanceMetricsArtifact } from '~/app/modelCatalogTypes';
import { ModelCatalogContext } from '~/app/context/modelCatalog/ModelCatalogContext';
import { getActiveLatencyFieldName } from '~/app/pages/modelCatalog/utils/modelCatalogUtils';
import { SortOrder } from '~/concepts/modelCatalog/const';
import { useHardwareConfigColumns } from '~/app/pages/modelCatalog/hooks/useHardwareConfigColumns';
import HardwareConfigurationTableRow from './HardwareConfigurationTableRow';
import HardwareConfigurationFilterToolbar from './HardwareConfigurationFilterToolbar';

type HardwareConfigurationTableProps = {
  performanceArtifacts: CatalogPerformanceMetricsArtifact[];
  isLoading?: boolean;
  onSortChange?: (sort: { orderBy?: string; sortOrder?: string }) => void;
};

const HardwareConfigurationTable: React.FC<HardwareConfigurationTableProps> = ({
  performanceArtifacts,
  isLoading = false,
  onSortChange,
}) => {
  const { filters, resetPerformanceFiltersToDefaults } = React.useContext(ModelCatalogContext);

  // Note: Filtering is now done server-side via the /performance_artifacts endpoint.
  // The performanceArtifacts prop contains pre-filtered data from the server.

  // Get the active latency filter field name (if any)
  const activeLatencyField = getActiveLatencyFieldName(filters);

  // Use the custom hook that combines manage columns with the latency filter + sort logic
  const {
    columns,
    manageColumnsResult,
    sortState: { sortColumn, sortDirection, setSortField, setSortDirection },
  } = useHardwareConfigColumns(activeLatencyField);

  const orderBy = sortColumn?.sortValueType
    ? `${sortColumn.field}.${sortColumn.sortValueType}`
    : undefined;
  React.useEffect(() => {
    if (!orderBy) {
      onSortChange?.({});
      return;
    }

    onSortChange?.({
      orderBy,
      sortOrder: sortDirection === 'asc' ? SortOrder.ASC : SortOrder.DESC,
    });
  }, [onSortChange, orderBy, sortDirection]);

  // The API orders stored metrics before pagination. Only replicas and total RPS
  // are calculated after pagination and need to be sorted on the loaded rows.
  const rows = React.useMemo(() => {
    const compare = sortColumn?.sortable;
    if (!sortColumn || typeof compare !== 'function') {
      return performanceArtifacts;
    }
    const direction = sortDirection === 'asc' ? 1 : -1;
    return performanceArtifacts.toSorted((a, b) => direction * compare(a, b, sortColumn.field));
  }, [performanceArtifacts, sortColumn, sortDirection]);

  if (isLoading) {
    return <Spinner size="lg" />;
  }

  const handleClearFilters = () => {
    // On details page, reset performance filters to defaults (not basic filters from landing page)
    resetPerformanceFiltersToDefaults();
  };

  const manageColumnsButton = (
    <Button
      variant="link"
      icon={<ColumnsIcon />}
      onClick={manageColumnsResult.openModal}
      data-testid="manage-columns-button"
    >
      Customize columns
    </Button>
  );

  const toolbarContent = (
    <HardwareConfigurationFilterToolbar
      onResetAllFilters={handleClearFilters}
      includePerformanceFilters
      toolbarActions={manageColumnsButton}
    />
  );

  return (
    <>
      {toolbarContent}
      <InnerScrollContainer>
        <TableBase
          data-testid="hardware-configuration-table"
          variant="compact"
          data={rows}
          columns={columns}
          onClearFilters={handleClearFilters}
          getColumnSort={getTableColumnSort({
            columns,
            sortField: sortColumn?.field,
            sortDirection,
            setSortField,
            setSortDirection,
          })}
          emptyTableView={<DashboardEmptyTableView onClearFilters={handleClearFilters} />}
          rowRenderer={(artifact: CatalogPerformanceMetricsArtifact) => (
            <HardwareConfigurationTableRow
              key={artifact.customProperties?.config_id?.string_value}
              performanceArtifact={artifact}
              columns={columns}
            />
          )}
        />
      </InnerScrollContainer>
      <ManageColumnsModal
        manageColumnsResult={manageColumnsResult}
        description="Manage the columns that appear in the hardware configuration table."
        dataTestId="hardware-config-manage-columns"
      />
    </>
  );
};

export default HardwareConfigurationTable;
