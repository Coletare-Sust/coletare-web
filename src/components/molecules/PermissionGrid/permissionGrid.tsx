import type { PermissionDTO } from "@/store/services/access";

type PermissionGridProps = {
  permissions: PermissionDTO[];
  isChecked: (permissionKey: string) => boolean;
  onToggle: (permissionKey: string) => void;
};

function groupByModule(permissions: PermissionDTO[]) {
  return permissions.reduce<Record<string, PermissionDTO[]>>(
    (groups, permission) => {
      const moduleName = permission.module || "Outras";
      groups[moduleName] = [...(groups[moduleName] ?? []), permission];
      return groups;
    },
    {}
  );
}

/** Permissões agrupadas por módulo, cada uma com a sua caixa de seleção. */
export default function PermissionGrid({
  permissions,
  isChecked,
  onToggle
}: PermissionGridProps) {
  return (
    <div className="space-y-6">
      {Object.entries(groupByModule(permissions)).map(
        ([module, modulePermissions]) => (
          <section key={module} className="space-y-3">
            <h3 className="text-base font-semibold text-heading">{module}</h3>
            <div className="grid gap-3 lg:grid-cols-2">
              {modulePermissions.map((permission) => {
                const checked = isChecked(permission.key);

                return (
                  <label
                    key={permission.key}
                    className={`flex cursor-pointer gap-3 rounded-lg border p-4 transition ${
                      checked
                        ? "border-input bg-muted"
                        : "border-divider bg-popover hover:border-input"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => onToggle(permission.key)}
                      className="mt-1 h-4 w-4 accent-greenBlue-800 dark:accent-brand-aqua"
                    />
                    <span>
                      <span className="block text-sm font-semibold text-heading">
                        {permission.label}
                      </span>
                      <span className="mt-1 block text-xs leading-relaxed text-muted-foreground">
                        {permission.description}
                      </span>
                    </span>
                  </label>
                );
              })}
            </div>
          </section>
        )
      )}
    </div>
  );
}
