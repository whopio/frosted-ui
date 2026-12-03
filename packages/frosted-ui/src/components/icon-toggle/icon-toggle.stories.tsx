import type { Meta, StoryObj } from '@storybook/react';

import { Bold16, Italic16, Strikethrough16, Underline16 } from '@frosted-ui/icons';
import React from 'react';
import { ButtonGroup, IconToggle, Text, iconTogglePropDefs } from '..';

const meta = {
  title: 'Controls/IconToggle',
  component: IconToggle,
  args: {
    disabled: false,
    'aria-label': 'Bold',
    children: <Bold16 />,
  },
  parameters: {
    layout: 'centered',
  },
  tags: ['autodocs'],
} satisfies Meta<typeof IconToggle>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {
    size: iconTogglePropDefs.size.default,
    variant: iconTogglePropDefs.variant.default,
    color: iconTogglePropDefs.color.default,
  },
};

export const Variant: Story = {
  render: (args) => (
    <div
      style={{ display: 'grid', gridTemplateColumns: 'auto auto auto', alignItems: 'center', gap: 'var(--space-3)' }}
    >
      {iconTogglePropDefs.variant.values.map((variant) => (
        <React.Fragment key={variant}>
          <Text size="2" color="gray">
            {variant}
          </Text>
          <IconToggle {...args} variant={variant} />
          <IconToggle {...args} variant={variant} defaultPressed />
        </React.Fragment>
      ))}
    </div>
  ),
};

export const Size: Story = {
  render: (args) => (
    <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
      {iconTogglePropDefs.size.values.map((size) => (
        <IconToggle {...args} key={size} size={size} />
      ))}
    </div>
  ),
};

export const Disabled: Story = {
  render: (args) => (
    <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
      <IconToggle {...args} disabled />
      <IconToggle {...args} disabled defaultPressed />
    </div>
  ),
};

export const InButtonGroup: Story = {
  render: (args) => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
      {iconTogglePropDefs.variant.values
        .filter((variant) => variant !== 'ghost')
        .map((variant) => (
          <ButtonGroup key={variant} variant={variant} size={args.size} aria-label="Text formatting">
            <IconToggle aria-label="Bold" defaultPressed>
              <Bold16 />
            </IconToggle>
            <IconToggle aria-label="Italic">
              <Italic16 />
            </IconToggle>
            <IconToggle aria-label="Underline" defaultPressed>
              <Underline16 />
            </IconToggle>
            <IconToggle aria-label="Strikethrough">
              <Strikethrough16 />
            </IconToggle>
          </ButtonGroup>
        ))}
    </div>
  ),
};
