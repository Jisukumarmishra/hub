import React from 'react';
import '@testing-library/jest-dom';
import { act, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { BrowserStorageContextProvider } from 'mod-arch-core';
import { mockHardwareConfigurationArtifact } from '~/__mocks__/mockCatalogModelArtifactList';
import HardwareConfigurationTable from '~/app/pages/modelCatalog/components/HardwareConfigurationTable';
import { HARDWARE_CONFIG_COLUMNS_STORAGE_KEY } from '~/app/pages/modelCatalog/components/HardwareConfigurationTableColumns';
import { getActiveLatencyFieldName } from '~/app/pages/modelCatalog/utils/modelCatalogUtils';
import { useHardwareConfigColumns } from '~/app/pages/modelCatalog/hooks/useHardwareConfigColumns';

jest.mock('~/app/context/modelCatalog/ModelCatalogContext', () => ({
  ModelCatalogContext: React.createContext({ filters: {} }),
}));
jest.mock(
  '~/app/pages/modelCatalog/components/HardwareConfigurationFilterToolbar',
  () => () => null,
);
jest.mock('~/app/pages/modelCatalog/utils/modelCatalogUtils', () => ({
  getActiveLatencyFieldName: jest.fn(),
}));

const rows = [
  mockHardwareConfigurationArtifact('GPU Z', 2, 20),
  mockHardwareConfigurationArtifact('GPU A', 1),
];
const hardwareNames = () => screen.getAllByText(/^GPU /).map((cell) => cell.textContent);

describe('HardwareConfigurationTable sorting', () => {
  beforeEach(() => {
    jest.mocked(getActiveLatencyFieldName).mockReturnValue(undefined);
    localStorage.removeItem(HARDWARE_CONFIG_COLUMNS_STORAGE_KEY);
  });

  it('preserves the initial catalog order until a sort is selected', () => {
    render(<HardwareConfigurationTable performanceArtifacts={rows} onSortChange={jest.fn()} />);
    expect(hardwareNames()).toEqual(['GPU Z', 'GPU A']);
  });

  it('requests a string property sort and reverses it on the second click', () => {
    const onSortChange = jest.fn();
    render(<HardwareConfigurationTable performanceArtifacts={rows} onSortChange={onSortChange} />);
    const header = screen.getByRole('button', { name: 'Hardware configuration' });
    fireEvent.click(header);
    expect(onSortChange).toHaveBeenLastCalledWith({
      orderBy: 'hardware_configuration.string_value',
      sortOrder: 'ASC',
    });
    fireEvent.click(header);
    expect(onSortChange).toHaveBeenLastCalledWith({
      orderBy: 'hardware_configuration.string_value',
      sortOrder: 'DESC',
    });
  });

  it('sorts by the active latency property and keeps missing metrics last across pages', () => {
    jest.mocked(getActiveLatencyFieldName).mockReturnValue('artifacts.ttft_p90.double_value');
    const onSortChange = jest.fn();
    const { rerender } = render(
      <HardwareConfigurationTable performanceArtifacts={[rows[0]]} onSortChange={onSortChange} />,
      { wrapper: BrowserStorageContextProvider },
    );
    expect(onSortChange).toHaveBeenLastCalledWith({
      orderBy: 'ttft_p90.double_value',
      sortOrder: 'ASC',
    });
    rerender(
      <HardwareConfigurationTable performanceArtifacts={rows} onSortChange={onSortChange} />,
    );
    expect(hardwareNames()).toEqual(['GPU Z', 'GPU A']);
  });

  it('sorts calculated replicas locally without requesting an unavailable property', () => {
    const onSortChange = jest.fn();
    render(<HardwareConfigurationTable performanceArtifacts={rows} onSortChange={onSortChange} />);
    fireEvent.click(screen.getByRole('button', { name: 'Replicas' }));
    expect(hardwareNames()).toEqual(['GPU A', 'GPU Z']);
    expect(onSortChange).toHaveBeenLastCalledWith({});
  });

  it('keeps the selected sort when columns move and clears it when the column is hidden', () => {
    const { result } = renderHook(() => useHardwareConfigColumns(undefined), {
      wrapper: BrowserStorageContextProvider,
    });
    act(() => result.current.sortState.setSortField('replicas'));
    const setVisible = (fields: string[]) =>
      act(() => result.current.manageColumnsResult.setVisibleColumnIds(fields));
    setVisible(['total_requests_per_second', 'replicas']);
    expect(result.current.sortState.sortColumn?.field).toBe('replicas');
    setVisible(['total_requests_per_second']);
    expect(result.current.sortState.sortColumn).toBeUndefined();
    setVisible(['replicas']);
    expect(result.current.sortState.sortColumn).toBeUndefined();
  });
});
