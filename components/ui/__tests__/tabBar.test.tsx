import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Activity, Info, Settings } from 'lucide-react';
import { TabBar } from '@/components/ui';

const tabs = [
  { value: 'overview', label: 'Overview', icon: Info },
  { value: 'activity', label: 'Activity', icon: Activity },
  { value: 'options', label: 'Options', icon: Settings },
] as const;

describe('TabBar', () => {
  it('renders the pill tabs with the active one selected', async () => {
    const onChange = jest.fn();
    render(<TabBar tabs={[...tabs]} value="activity" onChange={onChange} label="Movies" />);

    expect(screen.getByRole('tablist', { name: 'Movies' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Activity' })).toHaveAttribute('aria-selected', 'true');

    await userEvent.click(screen.getByRole('tab', { name: 'Options' }));
    expect(onChange).toHaveBeenCalledWith('options');
  });

  it('opens a drawer listing every tab and closes it after picking one', async () => {
    const onChange = jest.fn();
    render(<TabBar tabs={[...tabs]} value="overview" onChange={onChange} label="Movies" />);

    const trigger = screen.getByRole('button', { name: 'Movies: Overview' });
    expect(trigger).toHaveTextContent('1 / 3');

    await userEvent.click(trigger);
    const drawer = await screen.findByRole('dialog', { name: 'Movies' });
    expect(drawer).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Overview' })).toHaveAttribute(
      'aria-current',
      'page'
    );

    await userEvent.click(screen.getByRole('button', { name: 'Activity' }));
    expect(onChange).toHaveBeenCalledWith('activity');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });
});
