"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useSaveStatus } from "@/hooks/use-save-status";
import { useTRPC } from "@/server/trpc/client";
import { authClient } from "@/lib/auth-client";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSkeleton,
  SidebarRail,
} from "@/components/ui/sidebar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Building2,
  ChevronUp,
  FolderOpen,
  LogOut,
  Plus,
  User,
} from "lucide-react";

export function ProjectSidebar() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { queue } = useSaveStatus();
  const trpc = useTRPC();
  const { data: session } = authClient.useSession();
  const user = session?.user;
  const isAnonymous = Boolean(user?.isAnonymous);
  const displayName = isAnonymous ? "Guest workspace" : user?.name ?? "User";
  const displayDetail = isAnonymous ? "Anonymous session" : user?.email ?? "";
  const { data: projects, isPending, error, refetch } = useQuery(
    trpc.project.list.queryOptions()
  );

  async function handleSignOut() {
    if (isAnonymous && !window.confirm(
      "Reset this guest session? You will lose access to your projects. Export any results you want to keep first."
    )) return;
    if (!(await queue.flush())) return;
    try {
      const { error } = await authClient.signOut();
      if (error) throw new Error(error.message);
      queryClient.clear();
      router.replace("/");
    } catch {
      toast.error("Could not sign out. Please try again.");
    }
  }

  return (
    <Sidebar collapsible="icon" className="print:hidden">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" render={<Link href="/" />}>
              <div className="flex aspect-square size-8 items-center justify-center rounded-xl bg-eurac-red text-white shadow-xs glow-eurac">
                <Building2 className="size-4" />
              </div>
              <div className="flex flex-col gap-0.5 leading-none">
                <span className="font-bold tracking-tight text-foreground">
                  LCC<span className="text-eurac-red">zero</span>
                </span>
                <span className="text-[11px] font-medium text-muted-foreground">
                  Life-Cycle Cost Engine
                </span>
              </div>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Projects</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton render={<Link href="/projects" />}>
                  <Plus className="size-4" />
                  <span>New Project</span>
                </SidebarMenuButton>
              </SidebarMenuItem>

              {isPending &&
                Array.from({ length: 3 }).map((_, i) => (
                  <SidebarMenuItem key={i}>
                    <SidebarMenuSkeleton showIcon />
                  </SidebarMenuItem>
                ))}

              {error && (
                <SidebarMenuItem>
                  <SidebarMenuButton onClick={() => void refetch()}>
                    Reload project list
                  </SidebarMenuButton>
                </SidebarMenuItem>
              )}

              {projects?.map((project) => (
                <SidebarMenuItem key={project.id}>
                  <SidebarMenuButton
                    tooltip={project.name}
                    render={<Link href={`/projects/${project.id}/info`} />}
                  >
                    <FolderOpen className="size-4" />
                    <span className="truncate">{project.name}</span>
                  </SidebarMenuButton>
                  <SidebarMenuBadge className="text-[11px] font-semibold tabular-nums">
                    {project._count.variants}
                  </SidebarMenuBadge>
                </SidebarMenuItem>
              ))}

              {projects && projects.length === 0 && (
                <SidebarMenuItem>
                  <div className="px-2 py-3 text-xs text-muted-foreground">
                    No projects yet
                  </div>
                </SidebarMenuItem>
              )}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <SidebarMenuButton size="lg" />
                }
              >
                <div className="flex aspect-square size-8 items-center justify-center rounded-lg bg-muted">
                  <User className="size-4" />
                </div>
                <div className="flex flex-col gap-0.5 leading-none">
                  <span className="truncate text-sm font-medium">
                    {displayName}
                  </span>
                  <span className="truncate text-xs text-muted-foreground">
                    {displayDetail}
                  </span>
                </div>
                <ChevronUp className="ml-auto size-4" />
              </DropdownMenuTrigger>
              <DropdownMenuContent side="top" align="start">
                <DropdownMenuItem disabled>
                  <User className="mr-2 size-4" />
                  {isAnonymous ? "Temporary browser workspace" : user?.email ?? "Account"}
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem disabled={!user} onClick={handleSignOut}>
                  <LogOut className="mr-2 size-4" />
                  {isAnonymous ? "Reset session" : "Sign out"}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>

      <SidebarRail />
    </Sidebar>
  );
}
