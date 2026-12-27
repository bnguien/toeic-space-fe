import { useCurrentUser } from "@/modules/auth";
import { ClassSessionList } from "./ClassSessionList";
import { useSessionActions } from "./space/useSessionActions";
import { TeacherSessionDetail } from "./TeacherSessionDetail";

/** Scheduled sessions of one class: the open session on top, then the list with its actions. */
export function TeacherClassSessions({
  classId,
  classStatus,
  selectedId,
  onSelectedChange,
}: {
  classId: string;
  classStatus: string;
  selectedId: string | null;
  onSelectedChange: (id: string | null) => void;
}) {
  const teacher = useCurrentUser();
  const canManage = classStatus === "Active";
  const actions = useSessionActions({ canManage: () => canManage });
  return (
    <>
      {selectedId && (
        <TeacherSessionDetail
          key={selectedId}
          panel
          sessionId={selectedId}
          teacherId={teacher?.id}
          teacherName={teacher?.fullName}
          canManage={canManage}
          canManageMaterials={canManage}
          now={actions.now}
          onEdit={(session) => void actions.openEdit(session)}
          onCancel={actions.startCancel}
          onComplete={actions.startComplete}
          onClose={() => onSelectedChange(null)}
        />
      )}
      <ClassSessionList
        key={classId}
        classId={classId}
        audience="teacher"
        selectedId={selectedId}
        searchable
        onSelect={(session) => onSelectedChange(session.id)}
        renderActions={actions.menu}
      />
      {actions.dialogs}
    </>
  );
}
