import type { Meta, StoryObj } from '@storybook/react-vite';
import { Button } from './button';

const meta = {
  title: 'Shared/Button',
  component: Button,
  args: { children: 'Assign driver' },
} satisfies Meta<typeof Button>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Primary: Story = {};

export const Secondary: Story = {
  args: { variant: 'secondary', children: 'View assignment' },
};

export const KeyboardFocus: Story = {
  args: { autoFocus: true, children: 'Continue with keyboard' },
};

export const MobileWidth: Story = {
  render: (args) => (
    <div className="w-80 max-w-full">
      <Button {...args} className="w-full" />
    </div>
  ),
};
