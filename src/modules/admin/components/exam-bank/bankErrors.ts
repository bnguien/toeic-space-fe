import { isAxiosError } from "axios";
import { apiErrorMessage } from "../../utils/apiError";

const messages: Record<string, string> = {
  duplicate_code: "Mã đề đã được sử dụng, kể cả trong đề đã xóa. Hãy chọn mã khác.",
  duplicate_question_number: "Số câu này đã có trong đề. Hãy chọn số khác.",
  invalid_reference: "Nhóm câu phải thuộc cùng đề và cùng Part với câu hỏi.",
  concurrency_conflict: "Dữ liệu đã thay đổi. Đóng biểu mẫu và tải lại trước khi sửa tiếp.",
  passage_in_use:
    "Nhóm còn câu hỏi. Hãy chuyển hoặc xóa các câu liên kết trước khi đổi đề, đổi Part hoặc xóa nhóm.",
  question_locked: "Nội dung đang bị khóa do đã xuất bản hoặc đã có bài làm của học viên.",
  practice_set_not_publishable: "Thay đổi này làm bộ luyện tập đã xuất bản không còn hợp lệ.",
};

export function bankError(error: unknown) {
  if (!isAxiosError(error)) return apiErrorMessage(error);
  const data = error.response?.data;
  const detail = typeof data?.detail === "string" ? data.detail : "";
  if (data?.code === "test_not_publishable") {
    const problems = detail
      .replace(/^The test cannot be published: /, "")
      .replace(/The test has (\d+) questions instead of (\d+)\./g, "Đề có $1/$2 câu.")
      .replace(/Part (\d+) has (\d+) questions instead of (\d+)\./g, "Part $1 có $2/$3 câu.")
      .replace("Duplicate question numbers", "Trùng số câu")
      .replace(
        "questions have a number outside the standard range of their part.",
        "câu có số ngoài khoảng của Part.",
      )
      .replace(
        "Part 3/4/6/7 questions are not linked to a passage.",
        "câu Part 3/4/6/7 chưa có nhóm.",
      )
      .replace("questions are not Active.", "câu chưa ở trạng thái Đang sử dụng.");
    return `Chưa thể xuất bản đề. ${problems}`;
  }
  if (data?.code === "question_locked") {
    if (detail.includes("test is published"))
      return "Đề đã xuất bản. Hãy đưa đề về bản nháp trước khi thay đổi.";
    const published = detail.match(/published practice sets \(([^)]+)\)/i);
    if (published)
      return `Câu hỏi đang dùng trong bộ luyện tập đã xuất bản (${published[1]}). Hãy gỡ câu khỏi bộ hoặc chuyển bộ về nháp trước.`;
    if (/practice set/i.test(detail))
      return "Không thể đổi Part khi câu hỏi đang được dùng trong bộ luyện tập.";
    if (detail.includes("learner answers"))
      return "Đã có bài làm của học viên. Hãy giữ nguyên nội dung bị khóa và tạo bản mới.";
  }
  if (error.response?.status === 400 && data?.errors) {
    const errors = Object.values(data.errors)
      .flat()
      .filter((item) => typeof item === "string");
    if (errors.length) return "Kiểm tra dữ liệu. " + errors.join(" ");
  }
  return apiErrorMessage(error, messages);
}
