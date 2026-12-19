import { apiErrorMessage } from "./apiError";

export function adminId(value: string | null) {
  return value && /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(value)
    ? value.toLowerCase()
    : null;
}

export function adminError(error: unknown) {
  return apiErrorMessage(error, {
    teacher_ineligible: "Tài khoản không còn đủ điều kiện. Hãy kiểm tra lại vai trò và trạng thái.",
    teacher_directory_unavailable: "Chưa thể xác minh giáo viên. Vui lòng thử lại.",
    already_reviewed: "Đơn này đã được xử lý.",
    admin_required: "Tài khoản của bạn không còn quyền quản trị. Hãy đăng nhập lại.",
  });
}
