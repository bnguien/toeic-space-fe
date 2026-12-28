import { useAuditNames } from "../../hooks/useAuditNames";
import { useAdminOrder } from "../../hooks/useOrders";
import { adminError } from "../../utils/administration";
import { formatVnd } from "../../utils/analytics";
import {
  DISCOUNT_SOURCE,
  FULFILLMENT,
  ORDER_STATUS,
  TRANSACTION_STATUS,
  labelOf,
} from "../../utils/orders";
import { formatDateTime } from "../../utils/userManagement";
import {
  Badge,
  Button,
  ButtonLink,
  Drawer,
  DrawerSection,
  EmptyState,
  Facts,
  Highlights,
} from "../ui";
import styles from "./revenue.module.css";

/** One order with its buyer, amounts and the bank transactions received for it. */
export function OrderDetailDrawer({ id, onClose }: { id: string | null; onClose: () => void }) {
  const query = useAdminOrder(id);
  const order = query.data?.order;
  const names = useAuditNames(order ? [order.userId] : []);
  const status = order && labelOf(ORDER_STATUS, order.status);
  const fulfillment = order && labelOf(FULFILLMENT, order.fulfillment);

  return (
    <Drawer
      open={Boolean(id)}
      title={order?.orderCode ?? "Đơn hàng"}
      subtitle={order ? formatDateTime(order.createdAt) : undefined}
      meta={
        status &&
        fulfillment && (
          <>
            <Badge tone={status.tone} dot>
              {status.label}
            </Badge>
            {order.status === "Paid" && <Badge tone={fulfillment.tone}>{fulfillment.label}</Badge>}
          </>
        )
      }
      onClose={onClose}
      footer={
        order && (
          <>
            <ButtonLink size="sm" to={`/admin/students/list?user=${order.userId}`}>
              Xem học viên
            </ButtonLink>
            <ButtonLink size="sm" to={`/admin/courses/list/${order.courseId}`}>
              Xem khóa học
            </ButtonLink>
          </>
        )
      }
    >
      {query.isError ? (
        <EmptyState
          title="Chưa tải được đơn hàng"
          description={adminError(query.error)}
          action={<Button onClick={() => void query.refetch()}>Thử lại</Button>}
        />
      ) : !order ? (
        <EmptyState title="Đang tải..." image={false} />
      ) : (
        <>
          <Highlights
            items={[
              { label: "Thành tiền", value: formatVnd(order.finalAmount), accent: true },
              { label: "Giá gốc", value: formatVnd(order.originalAmount) },
              { label: "Đã giảm", value: formatVnd(order.discountAmount) },
            ]}
          />
          <DrawerSection title="Thông tin đơn">
            <Facts
              items={[
                { label: "Người mua", value: names.get(order.userId) ?? order.userId },
                { label: "Khóa học", value: order.courseTitle ?? order.courseId, wide: true },
                { label: "Nội dung chuyển khoản", value: order.paymentReference },
                {
                  label: "Giảm giá",
                  value:
                    order.couponCode ??
                    order.promotionName ??
                    DISCOUNT_SOURCE[order.discountSource] ??
                    order.discountSource,
                },
                { label: "Hạn thanh toán", value: formatDateTime(order.expiresAt) },
                {
                  label: "Thanh toán lúc",
                  value: order.paidAt ? formatDateTime(order.paidAt) : "Chưa thanh toán",
                },
              ]}
            />
          </DrawerSection>
          <DrawerSection title="Giao dịch ngân hàng">
            {query.data?.transactions.length ? (
              <ul className={styles.transactions}>
                {query.data.transactions.map((item) => {
                  const state = labelOf(TRANSACTION_STATUS, item.status);
                  return (
                    <li key={item.id}>
                      <div>
                        <strong className={styles.amount}>{formatVnd(item.amount)}</strong>
                        <Badge tone={state.tone}>{state.label}</Badge>
                      </div>
                      <small>
                        {formatDateTime(item.transactionAt)}
                        {item.bankReferenceCode && ` · ${item.bankReferenceCode}`}
                      </small>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <EmptyState title="Chưa có giao dịch" image={false} />
            )}
          </DrawerSection>
        </>
      )}
    </Drawer>
  );
}
