import { RouteGuard } from "@/components/guards/route-guard";
import { AttendanceContent } from "@/components/attendance/attendance-content";

export default function AttendancePage() {
  return (
    <RouteGuard module="attendance">
      <AttendanceContent />
    </RouteGuard>
  );
}
