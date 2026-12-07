"use client";

import { useEffect, useState } from "react";
import { Tabs, TabList, Tab, TabPanels, TabPanel } from "@kwyw/kayv-glass-ui";
import { useSettings } from "@/hooks/use-settings";
import { checkIsAdmin } from "@/lib/api/admin";
import type { Settings } from "@/lib/settings";
import { PageContainer } from "@/components/ui/page-container";
import { PageHeader } from "@/components/ui/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { ProfileTab } from "./_components/profile-tab";
import { AppearanceTab } from "./_components/appearance-tab";
import { NotificationsTab } from "./_components/notifications-tab";
import { AboutTab } from "./_components/about-tab";
import { UsersTab } from "./_components/users-tab";
import { DataTab } from "./_components/data-tab";

export default function SettingsPage() {
  const { settings, save, loaded } = useSettings();
  // The Users tab is only offered to admins. The check is a database call,
  // so it is false until it answers; the tab appears a moment later for an
  // admin and never for anyone else. Hiding the tab is a courtesy, not the
  // security: the database policies refuse non-admins regardless.
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    checkIsAdmin().then(setIsAdmin);
  }, []);

  function patch(changes: Partial<Settings>) {
    save({ ...settings, ...changes });
  }

  return (
    <PageContainer>
      <PageHeader
        breadcrumb={[{ label: "Today", href: "/dashboard" }, { label: "Settings" }]}
        title="Settings"
        subtitle="Manage your preferences and account."
      />

      <div className="relative max-w-2xl space-y-6">
        {/* Tabs mount only once preferences are read, so each form seeds its
            own state from the stored values rather than from the defaults. */}
        {!loaded ? (
          <Skeleton className="h-96 rounded-xl" />
        ) : (
          <Tabs defaultValue="profile">
            <TabList className="scroll-x">
              <Tab value="profile">Profile</Tab>
              <Tab value="appearance">Appearance</Tab>
              <Tab value="notifications">Notifications</Tab>
              <Tab value="data">Data</Tab>
              {isAdmin && <Tab value="users">Users</Tab>}
              <Tab value="about">About</Tab>
            </TabList>

            <TabPanels className="mt-4">
              <TabPanel value="profile">
                <ProfileTab settings={settings} onSave={patch} />
              </TabPanel>
              <TabPanel value="appearance">
                <AppearanceTab settings={settings} onSave={patch} />
              </TabPanel>
              <TabPanel value="notifications">
                <NotificationsTab settings={settings} onSave={patch} />
              </TabPanel>
              <TabPanel value="data">
                <DataTab />
              </TabPanel>
              {isAdmin && (
                <TabPanel value="users">
                  <UsersTab />
                </TabPanel>
              )}
              <TabPanel value="about">
                <AboutTab />
              </TabPanel>
            </TabPanels>
          </Tabs>
        )}
      </div>
    </PageContainer>
  );
}
