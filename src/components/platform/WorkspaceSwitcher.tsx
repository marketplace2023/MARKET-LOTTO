import { Combobox } from "@base-ui/react/combobox";
import {
  Building2,
  Check,
  ChevronsUpDown,
  LayoutDashboard,
  Search,
} from "lucide-react";
import "./workspace-switcher.css";

type Space = { value: string; label: string };

export function WorkspaceSwitcher({
  value,
  name,
  kind,
  canSwitch,
  workspaces,
  onChange,
}: {
  value: string;
  name: string;
  /** What the current space is, shown under its name. */
  kind?: string;
  canSwitch: boolean;
  workspaces: { id: string; name: string }[];
  onChange: (value: string) => void;
}) {
  const Icon = value ? Building2 : LayoutDashboard;
  const identity = (
    <>
      <span className="space-trigger-icon">
        <Icon size={19} />
      </span>
      <span className="space-trigger-copy">
        <strong>{name}</strong>
        <small>
          {kind ||
            (value ? "Operadora inspeccionada" : "Administración central")}
        </small>
      </span>
    </>
  );

  if (!canSwitch) return <div className="space-current">{identity}</div>;

  const items: Space[] = [
    { value: "", label: "Panel administrador" },
    ...workspaces.map((space) => ({ value: space.id, label: space.name })),
  ];
  return (
    <Combobox.Root
      items={items}
      value={items.find((item) => item.value === value) ?? null}
      isItemEqualToValue={(item, selected) => item.value === selected.value}
      onValueChange={(item) => {
        if (item && item.value !== value) onChange(item.value);
      }}
    >
      <Combobox.Trigger
        className="space-trigger"
        aria-label="Cambiar espacio de trabajo"
      >
        {identity}
        <ChevronsUpDown size={15} className="space-trigger-chevron" />
      </Combobox.Trigger>
      <Combobox.Portal>
        <Combobox.Positioner
          className="space-positioner"
          align="start"
          sideOffset={8}
          collisionPadding={12}
        >
          <Combobox.Popup
            className="space-popup"
            aria-label="Espacios de trabajo"
          >
            <div className="space-popup-heading">Tus espacios</div>
            <div className="space-search">
              <Search size={16} />
              <Combobox.Input
                aria-label="Buscar espacio de trabajo"
                placeholder="Buscar agencia…"
              />
            </div>
            <Combobox.Empty className="space-empty">
              No encontramos ese espacio.
            </Combobox.Empty>
            <Combobox.List className="space-list">
              {(item: Space) => {
                const ItemIcon = item.value ? Building2 : LayoutDashboard;
                return (
                  <Combobox.Item
                    className="space-option"
                    key={item.value}
                    value={item}
                  >
                    <span className="space-option-icon">
                      <ItemIcon size={18} />
                    </span>
                    <span className="space-option-copy">
                      <strong>{item.label}</strong>
                      <small>
                        {item.value ? "Vista de agencia" : "Todas las agencias"}
                      </small>
                    </span>
                    <Combobox.ItemIndicator className="space-option-check">
                      <Check size={17} />
                    </Combobox.ItemIndicator>
                  </Combobox.Item>
                );
              }}
            </Combobox.List>
          </Combobox.Popup>
        </Combobox.Positioner>
      </Combobox.Portal>
    </Combobox.Root>
  );
}
