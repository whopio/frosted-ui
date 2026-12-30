// Components name what they are to the agent here. `frosted-ui/agent` maps each name to its
// ui-sdk primitive, so apps without agents never load ui-sdk.
const agentAccordion = 'accordion';
const agentAlertDialog = 'alert-dialog';
const agentButton = 'button';
const agentCalendar = 'calendar';
const agentCheckbox = 'checkbox';
const agentCombobox = 'combobox';
const agentContextMenu = 'context-menu';
const agentDateInput = 'date-input';
const agentDatePicker = 'date-picker';
const agentDialog = 'dialog';
const agentDrawer = 'drawer';
const agentField = 'field';
const agentInput = 'input';
// A link the page marks as current with `aria-current`, like a nav's.
const agentLink = 'link';
const agentMenu = 'menu';
const agentNumberInput = 'number-input';
const agentPopover = 'popover';
const agentRadio = 'radio';
const agentSegmentedControl = 'segmented-control';
// A segmented control built on radios rather than tabs.
const agentSegmentedRadio = 'segmented-radio';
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
  | typeof agentCalendar
  | typeof agentCheckbox
  | typeof agentCombobox
  | typeof agentContextMenu
  | typeof agentDateInput
  | typeof agentDatePicker
  | typeof agentDialog
  | typeof agentDrawer
  | typeof agentField
  | typeof agentInput
  | typeof agentLink
  | typeof agentMenu
  | typeof agentNumberInput
  | typeof agentPopover
  | typeof agentRadio
  | typeof agentSegmentedControl
  | typeof agentSegmentedRadio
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
  agentCalendar,
  agentCheckbox,
  agentCombobox,
  agentContextMenu,
  agentDateInput,
  agentDatePicker,
  agentDialog,
  agentDrawer,
  agentField,
  agentInput,
  agentLink,
  agentMenu,
  agentNumberInput,
  agentPopover,
  agentRadio,
  agentSegmentedControl,
  agentSegmentedRadio,
  agentSelect,
  agentSlider,
  agentSwitch,
  agentTabs,
  agentTextarea,
  agentToggle,
  agentToggleGroup,
};
export type { AgentKind };
