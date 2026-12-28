// Components name what they are to the agent here. `frosted-ui/agent` maps each name to its
// ui-sdk primitive, so apps without agents never load ui-sdk.
const agentAccordion = 'accordion';
const agentAlertDialog = 'alert-dialog';
const agentButton = 'button';
const agentCheckbox = 'checkbox';
const agentCombobox = 'combobox';
const agentContextMenu = 'context-menu';
const agentDialog = 'dialog';
const agentDrawer = 'drawer';
const agentInput = 'input';
const agentMenu = 'menu';
const agentNumberInput = 'number-input';
const agentPopover = 'popover';
const agentRadio = 'radio';
const agentSegmentedControl = 'segmented-control';
const agentSelect = 'select';
const agentSlider = 'slider';
const agentSwitch = 'switch';
const agentTabs = 'tabs';
const agentTextarea = 'textarea';
const agentToggle = 'toggle';
const agentToggleGroup = 'toggle-group';

type AgentKind =
  | typeof agentAccordion
  | typeof agentAlertDialog
  | typeof agentButton
  | typeof agentCheckbox
  | typeof agentCombobox
  | typeof agentContextMenu
  | typeof agentDialog
  | typeof agentDrawer
  | typeof agentInput
  | typeof agentMenu
  | typeof agentNumberInput
  | typeof agentPopover
  | typeof agentRadio
  | typeof agentSegmentedControl
  | typeof agentSelect
  | typeof agentSlider
  | typeof agentSwitch
  | typeof agentTabs
  | typeof agentTextarea
  | typeof agentToggle
  | typeof agentToggleGroup;

export {
  agentAccordion,
  agentAlertDialog,
  agentButton,
  agentCheckbox,
  agentCombobox,
  agentContextMenu,
  agentDialog,
  agentDrawer,
  agentInput,
  agentMenu,
  agentNumberInput,
  agentPopover,
  agentRadio,
  agentSegmentedControl,
  agentSelect,
  agentSlider,
  agentSwitch,
  agentTabs,
  agentTextarea,
  agentToggle,
  agentToggleGroup,
};
type AgentItem = { value: string; label: string };

export type { AgentItem, AgentKind };
