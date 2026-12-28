import mascotReading from "@/assets/mascot/oy2-reading.png";

import { LegalLink } from "../components/LegalLink";
import { LegalPage, type LegalSection } from "../components/LegalPage";
import { LegalValue } from "../components/LegalValue";

const SUMMARY = [
  "Bạn có thể học thử khi chưa có tài khoản. Có tài khoản thì tiến độ được lưu lại.",
  "Khóa học đã mua chỉ dùng cho tài khoản của bạn.",
  "Bài bạn viết vẫn là của bạn. Hãy tôn trọng người học khác khi đăng.",
];

const SECTIONS: readonly LegalSection[] = [
  {
    id: "su-dung",
    title: "Khi bạn dùng TOEICSpace",
    body: (
      <p>
        TOEICSpace giúp bạn luyện TOEIC qua đề thi thử, nghe chép, từ vựng, ngữ pháp, video, khóa
        học và lớp học. Khi dùng website hoặc ứng dụng, bạn đồng ý với điều khoản này và{" "}
        <LegalLink to="/privacy">Chính sách bảo mật</LegalLink>.
      </p>
    ),
  },
  {
    id: "tai-khoan",
    title: "Tài khoản của bạn",
    body: (
      <ul>
        <li>Dùng email thật để nhận mã xác thực và lấy lại mật khẩu.</li>
        <li>Giữ kín mật khẩu. Đổi mật khẩu ngay nếu bạn thấy có người khác dùng tài khoản.</li>
        <li>Mỗi tài khoản dành cho một người học.</li>
      </ul>
    ),
  },
  {
    id: "thanh-toan",
    title: "Khóa học và thanh toán",
    body: (
      <>
        <p>
          Giá và khuyến mãi hiện ở trang thanh toán trước khi bạn chuyển khoản. Khóa học mở khi hệ
          thống nhận đúng số tiền và đúng nội dung chuyển khoản.
        </p>
        <p>
          Nếu bạn đã chuyển khoản mà khóa học chưa mở, hãy gửi mã đơn hàng tới{" "}
          <LegalValue name="supportEmail" />. Yêu cầu hoàn tiền: <LegalValue name="refundPolicy" />.
        </p>
      </>
    ),
  },
  {
    id: "lop-hoc",
    title: "Lớp học và bài nộp",
    body: (
      <p>
        Giáo viên của lớp xem được bài nộp, điểm và điểm danh của bạn trong lớp đó. Hạn nộp và số
        lượt nộp do giáo viên đặt cho từng bài.
      </p>
    ),
  },
  {
    id: "noi-dung-ban-dang",
    title: "Nội dung bạn đăng",
    body: (
      <>
        <p>
          Bạn giữ quyền với bài viết, bình luận và bài nộp của mình. Bạn cho phép TOEICSpace lưu và
          hiển thị chúng cho đúng người trong lớp hoặc trong bài học.
        </p>
        <p>
          Không đăng nội dung xúc phạm, quảng cáo, lộ đề hoặc lấy của người khác khi chưa được phép.
        </p>
      </>
    ),
  },
  {
    id: "ban-quyen",
    title: "Đề thi, video và nhãn hiệu",
    body: (
      <>
        <p>
          Bạn được dùng nội dung trên TOEICSpace để tự học, không sao chép để bán hoặc đăng lại.
          Video được phát từ YouTube và thuộc về chủ kênh.
        </p>
        <p>
          Điểm thi thử chỉ là ước tính. TOEIC là nhãn hiệu của ETS. TOEICSpace không thuộc ETS và
          không được ETS bảo trợ.
        </p>
      </>
    ),
  },
  {
    id: "khoa-xoa-tai-khoan",
    title: "Khi tài khoản bị khóa hoặc xóa",
    body: (
      <p>
        Tài khoản vi phạm điều khoản có thể bị tạm khóa. Muốn xóa tài khoản, bạn gửi yêu cầu tới{" "}
        <LegalValue name="supportEmail" />.
      </p>
    ),
  },
  {
    id: "lien-he",
    title: "Thay đổi và liên hệ",
    body: (
      <p>
        Khi điều khoản đổi ở phần quan trọng, bạn sẽ nhận thông báo trước ngày áp dụng. Có điều chưa
        rõ, bạn viết cho <LegalValue name="supportEmail" />.
      </p>
    ),
  },
];

export function TermsPage() {
  return (
    <LegalPage
      title="Điều khoản sử dụng"
      description="Những điều bạn và TOEICSpace cùng tuân theo khi học trên website và ứng dụng."
      mascot={mascotReading}
      summary={SUMMARY}
      sections={SECTIONS}
    />
  );
}
