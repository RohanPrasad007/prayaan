import type { Meta, StoryObj } from '@storybook/react-vite';
import { Skeleton } from './skeleton';
import { Spinner } from './spinner';

const meta = {
  title: 'Shared/Loading',
  component: Skeleton,
} satisfies Meta<typeof Skeleton>;

export default meta;
type Story = StoryObj<typeof meta>;

export const SkeletonRow: Story = {
  render: () => (
    <div className="flex max-w-sm items-center gap-3" aria-label="Loading row">
      <Skeleton className="size-10 rounded-full" />
      <div className="flex flex-1 flex-col gap-2">
        <Skeleton className="h-3 w-1/2" />
        <Skeleton className="h-3 w-3/4" />
      </div>
    </div>
  ),
};

export const Busy: Story = {
  render: () => <Spinner aria-label="Loading assignment" />,
};
