import type { Meta, StoryObj } from '@storybook/react';

import { Star16, StarFilled16 } from '@frosted-ui/icons';
import React from 'react';
import { Text, Toggle, togglePropDefs } from '..';

const meta = {
  title: 'Controls/Toggle',
  component: Toggle,
  args: {
    disabled: false,
    children: 'Toggle',
  },
  argTypes: {
    size: { control: 'inline-radio', options: togglePropDefs.size.values },
    variant: { control: 'select', options: togglePropDefs.variant.values },
    shape: { control: 'inline-radio', options: togglePropDefs.shape.values },
    color: { control: 'select', options: togglePropDefs.color.values },
    highContrast: { control: 'boolean' },
  },
  parameters: {
    layout: 'centered',
  },
  tags: ['autodocs'],
} satisfies Meta<typeof Toggle>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {
    size: togglePropDefs.size.default,
    variant: togglePropDefs.variant.default,
    color: togglePropDefs.color.default,
  },
};

export const Variant: Story = {
  render: (args) => (
    <div
      style={{ display: 'grid', gridTemplateColumns: 'auto auto auto', alignItems: 'center', gap: 'var(--space-3)' }}
    >
      {togglePropDefs.variant.values.map((variant) => (
        <React.Fragment key={variant}>
          <Text size="2" color="gray">
            {variant}
          </Text>
          <Toggle {...args} variant={variant}>
            Off
          </Toggle>
          <Toggle {...args} variant={variant} defaultPressed>
            On
          </Toggle>
        </React.Fragment>
      ))}
    </div>
  ),
};

export const Size: Story = {
  render: (args) => (
    <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
      {togglePropDefs.size.values.map((size) => (
        <Toggle {...args} key={size} size={size}>
          Size {size}
        </Toggle>
      ))}
    </div>
  ),
};

export const Shape: Story = {
  render: (args) => (
    <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-4)' }}>
      {togglePropDefs.shape.values.map((shape) => (
        <div key={shape} style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
          <Toggle {...args} shape={shape}>
            Off
          </Toggle>
          <Toggle {...args} shape={shape} defaultPressed>
            On
          </Toggle>
        </div>
      ))}
    </div>
  ),
};

export const HighContrast: Story = {
  render: (args) => (
    <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
      {togglePropDefs.variant.values.map((variant) => (
        <Toggle {...args} key={variant} variant={variant} highContrast defaultPressed>
          {variant}
        </Toggle>
      ))}
    </div>
  ),
};

export const Disabled: Story = {
  render: (args) => (
    <div
      style={{ display: 'grid', gridTemplateColumns: 'auto auto auto', alignItems: 'center', gap: 'var(--space-3)' }}
    >
      {togglePropDefs.variant.values.map((variant) => (
        <React.Fragment key={variant}>
          <Text size="2" color="gray">
            {variant}
          </Text>
          <Toggle {...args} variant={variant} disabled>
            Off
          </Toggle>
          <Toggle {...args} variant={variant} disabled defaultPressed>
            On
          </Toggle>
        </React.Fragment>
      ))}
    </div>
  ),
};

export const Controlled: Story = {
  render: function Render(args) {
    const [pressed, setPressed] = React.useState(false);
    return (
      <Toggle {...args} pressed={pressed} onPressedChange={setPressed}>
        {pressed ? <StarFilled16 /> : <Star16 />}
        {pressed ? 'Starred' : 'Star'}
      </Toggle>
    );
  },
};
