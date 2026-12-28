import {
  Bell,
  BookOpen,
  FileText,
  GraduationCap,
  Lock,
  NotebookText,
  PenLine,
  ShieldCheck,
  User,
  Video,
} from "lucide-react";

import mascotLocked from "@/assets/mascot/oy2-locked.png";

import { LegalFactList, type LegalFact } from "../components/LegalFactList";
import { LegalLink } from "../components/LegalLink";
import { LegalPage, type LegalSection } from "../components/LegalPage";
import { LegalValue } from "../components/LegalValue";

const SUMMARY = [
  "Dữ liệu của bạn dùng để lưu tiến độ, chấm bài và tổ chức lớp học.",
  "Bạn xem và sửa được hồ sơ, tắt được thông báo.",
  "Bạn có thể gửi yêu cầu xóa tài khoản qua email hỗ trợ.",
];

const STORED_DATA: readonly LegalFact[] = [
  {
    icon: User,
    title: "Tài khoản",
    text: "Họ tên, email, mật khẩu đã mã hóa một chiều.",
    note: "Dùng để đăng nhập và lấy lại mật khẩu.",
  },
  {
    icon: PenLine,
    title: "Hồ sơ bạn tự điền",
    text: "Ảnh đại diện, số điện thoại, ngày sinh, giới tính, giới thiệu, mục tiêu điểm.",
    note: "Dùng để hiện hồ sơ và gợi ý lộ trình. Bạn có thể bỏ trống.",
  },
  {
    icon: BookOpen,
    title: "Việc học",
    text: "Bài làm, điểm, từ đã lưu, tiến độ nghe chép, ngữ pháp, video và khóa học.",
    note: "Dùng để chấm bài và học tiếp trên máy khác.",
  },
  {
    icon: GraduationCap,
    title: "Lớp học",
    text: "Bài nộp, tệp đính kèm, điểm danh, bài đăng và bình luận.",
    note: "Dùng để giáo viên chấm bài và theo dõi lớp.",
  },
  {
    icon: Lock,
    title: "Đơn hàng",
    text: "Mã đơn, khóa học, số tiền và kết quả chuyển khoản.",
    note: "Dùng để mở khóa học và đối soát.",
  },
  {
    icon: Bell,
    title: "Thiết bị nhận thông báo",
    text: "Mã nhận thông báo của điện thoại.",
    note: "Chỉ có khi bạn dùng ứng dụng và bật thông báo.",
  },
];

const OUTSIDE_SERVICES: readonly LegalFact[] = [
  {
    icon: NotebookText,
    title: "Google Gemini",
    text: "Nhận từ và câu bạn muốn tra để tìm nghĩa.",
  },
  {
    icon: Video,
    title: "YouTube và Google Meet",
    text: "Phát video bài học và mở buổi học trực tuyến.",
  },
  { icon: Bell, title: "Firebase", text: "Gửi thông báo tới điện thoại." },
  {
    icon: ShieldCheck,
    title: "SePay",
    text: "Báo cho hệ thống biết đơn hàng đã được chuyển khoản.",
  },
  { icon: FileText, title: "Cloudflare", text: "Lưu ảnh và tệp bạn tải lên." },
];

const SECTIONS: readonly LegalSection[] = [
  {
    id: "du-lieu-duoc-luu",
    title: "Dữ liệu được lưu",
    body: <LegalFactList facts={STORED_DATA} />,
  },
  {
    id: "ai-xem-duoc",
    title: "Ai xem được dữ liệu",
    body: (
      <ul>
        <li>
          <strong>Bạn</strong> xem được toàn bộ hồ sơ và kết quả của mình.
        </li>
        <li>
          <strong>Giáo viên của lớp</strong> xem bài nộp, điểm và điểm danh trong lớp đó.
        </li>
        <li>
          <strong>Bạn cùng lớp</strong> xem tên, ảnh và bài bạn đăng ở bảng tin.
        </li>
        <li>
          <strong>Quản trị viên</strong> xem dữ liệu khi cần hỗ trợ hoặc xử lý vi phạm.
        </li>
      </ul>
    ),
  },
  {
    id: "dich-vu-ben-ngoai",
    title: "Dịch vụ bên ngoài",
    body: (
      <>
        <p>Một số tính năng cần dịch vụ khác để chạy:</p>
        <LegalFactList facts={OUTSIDE_SERVICES} />
      </>
    ),
  },
  {
    id: "cookie",
    title: "Cookie và dữ liệu trên máy",
    body: (
      <p>
        Website dùng một cookie để giữ bạn đăng nhập. Trình duyệt cũng lưu vài lựa chọn như nền
        sáng, nền tối và tiến độ học thử. Xóa dữ liệu trình duyệt sẽ xóa các mục này.
      </p>
    ),
  },
  {
    id: "thoi-han-luu",
    title: "Dữ liệu được giữ bao lâu",
    body: (
      <p>
        Dữ liệu được giữ trong lúc tài khoản còn hoạt động. Khi tài khoản được xóa theo yêu cầu của
        bạn, dữ liệu cá nhân bị xóa hẳn sau ngày <LegalValue name="deletedDataRetention" />. Thông
        tin đơn hàng được giữ đến ngày <LegalValue name="orderRetention" /> để đối soát.
      </p>
    ),
  },
  {
    id: "quyen-cua-ban",
    title: "Quyền của bạn",
    body: (
      <ul>
        <li>
          Xem và sửa thông tin trong{" "}
          <LegalLink to="/profile" webOnly>
            Hồ sơ cá nhân
          </LegalLink>
          .
        </li>
        <li>Tắt thông báo trong ứng dụng.</li>
        <li>
          Xin một bản dữ liệu của mình qua <LegalValue name="supportEmail" />.
        </li>
        <li>
          Yêu cầu xóa tài khoản cùng dữ liệu học qua <LegalValue name="supportEmail" />.
        </li>
      </ul>
    ),
  },
  {
    id: "lien-he",
    title: "Thay đổi và liên hệ",
    body: (
      <p>
        Khi chính sách đổi ở phần quan trọng, bạn sẽ nhận thông báo trước ngày áp dụng. Câu hỏi về
        dữ liệu, bạn gửi tới <LegalValue name="supportEmail" />.
      </p>
    ),
  },
];

export function PrivacyPage() {
  return (
    <LegalPage
      title="Chính sách bảo mật"
      description="TOEICSpace lưu dữ liệu gì, dùng để làm gì và bạn điều khiển chúng ra sao."
      mascot={mascotLocked}
      summary={SUMMARY}
      sections={SECTIONS}
    />
  );
}
