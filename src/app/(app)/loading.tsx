import { ListLoadingShape } from "@/components/ui/list-loading-shape";
import { WorkspaceLoading } from "@/components/ui/workspace-loading";

export default function Loading() {
  return <WorkspaceLoading><ListLoadingShape /></WorkspaceLoading>;
}
