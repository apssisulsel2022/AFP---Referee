import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Bell, BellOff } from "lucide-react";
import {
  useNotificationPreferences,
  useUpdateNotificationPreferences,
  NOTIFICATION_TYPE_LABELS,
  NotificationType,
} from "@/hooks/useNotificationPreferences";

const NOTIFICATION_TYPES: NotificationType[] = [
  "honor",
  "assignment",
  "evaluation",
  "registration",
  "discussion",
  "learning",
  "pengurus",
  "event",
];

export const NotificationPreferences = () => {
  const { data: preferences, isLoading } = useNotificationPreferences();
  const updatePreferences = useUpdateNotificationPreferences();

  const handleToggle = (type: NotificationType, enabled: boolean) => {
    const key = `${type}_enabled`;
    updatePreferences.mutate({ [key]: enabled });
  };

  const getPreferenceValue = (type: NotificationType): boolean => {
    if (!preferences) return true;
    const key = `${type}_enabled` as keyof typeof preferences;
    const value = preferences[key];
    return value !== false;
  };

  const allEnabled = NOTIFICATION_TYPES.every((type) => getPreferenceValue(type));

  const toggleAll = (enabled: boolean) => {
    const updates: Record<string, boolean> = {};
    NOTIFICATION_TYPES.forEach((type) => {
      updates[`${type}_enabled`] = enabled;
    });
    updatePreferences.mutate(updates);
  };

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <Skeleton className="h-6 w-48" />
          <Skeleton className="h-4 w-64" />
        </CardHeader>
        <CardContent className="space-y-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="flex items-center justify-between">
              <Skeleton className="h-10 w-3/4" />
              <Skeleton className="h-6 w-10" />
            </div>
          ))}
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Bell className="h-5 w-5" />
              Preferensi Notifikasi
            </CardTitle>
            <CardDescription>
              Kelola jenis notifikasi yang ingin Anda terima
            </CardDescription>
          </div>
          <div className="flex items-center gap-2">
            <Label htmlFor="toggle-all" className="text-sm text-muted-foreground">
              {allEnabled ? "Nonaktifkan Semua" : "Aktifkan Semua"}
            </Label>
            <Switch
              id="toggle-all"
              checked={allEnabled}
              onCheckedChange={toggleAll}
              disabled={updatePreferences.isPending}
            />
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-1">
        {NOTIFICATION_TYPES.map((type) => {
          const { label, description } = NOTIFICATION_TYPE_LABELS[type];
          const enabled = getPreferenceValue(type);

          return (
            <div
              key={type}
              className="flex items-center justify-between p-3 rounded-lg hover:bg-muted/50 transition-colors"
            >
              <div className="flex items-start gap-3">
                <div className={`mt-0.5 ${enabled ? "text-primary" : "text-muted-foreground"}`}>
                  {enabled ? (
                    <Bell className="h-4 w-4" />
                  ) : (
                    <BellOff className="h-4 w-4" />
                  )}
                </div>
                <div>
                  <Label
                    htmlFor={`pref-${type}`}
                    className="font-medium cursor-pointer"
                  >
                    {label}
                  </Label>
                  <p className="text-sm text-muted-foreground">{description}</p>
                </div>
              </div>
              <Switch
                id={`pref-${type}`}
                checked={enabled}
                onCheckedChange={(checked) => handleToggle(type, checked)}
                disabled={updatePreferences.isPending}
              />
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
};
