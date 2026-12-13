import type { Preview } from '@storybook/react-vite';
import fleetStyles from '../../../apps/fleet-owner/src/assets/index.css?inline';
import vendorStyles from '../../../apps/vendor-web/src/app/globals.css?inline';

const preview: Preview = {
  globalTypes: {
    brand: {
      description: 'Application theme',
      toolbar: {
        title: 'VT app',
        icon: 'paintbrush',
        items: [
          { value: 'fleet', title: 'Fleet owner' },
          { value: 'vendor', title: 'Vendor' },
        ],
        dynamicTitle: true,
      },
    },
  },
  initialGlobals: { brand: 'fleet' },
  decorators: [
    (Story, context) => (
      <>
        <style>
          {context.globals.brand === 'vendor' ? vendorStyles : fleetStyles}
        </style>
        <div className="min-h-screen bg-background p-6 text-foreground">
          <Story />
        </div>
      </>
    ),
  ],
};

export default preview;
