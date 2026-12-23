import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { GraduationCap } from "lucide-react";
import { z } from "zod";
import { httpClient } from "@/services/http";
import styles from "./TeacherApplicationCard.module.css";

const url = "/identity/api/v1/me/teacher-application";
const schema = z.object({
  open: z.boolean(),
  isTeacher: z.boolean(),
  instructions: z.string(),
  status: z.enum(["Pending", "Approved", "Rejected"]).nullish(),
  reviewNote: z.string().nullish(),
  submittedAt: z.string().nullish(),
});

export function TeacherApplicationCard({ userId, teacher }: { userId: string; teacher: boolean }) {
  const client = useQueryClient();
  const [statement, setStatement] = useState("");
  const key = ["teacher-application", userId, teacher];
  const query = useQuery({
    queryKey: key,
    queryFn: async ({ signal }) => schema.parse((await httpClient.get(url, { signal })).data),
    retry: false,
    staleTime: 15_000,
    refetchOnWindowFocus: true,
  });
  const submit = useMutation({
    mutationFn: async () =>
      z
        .string()
        .uuid()
        .parse((await httpClient.post(url, { statement: statement.trim() })).data),
    retry: false,
    onSuccess: () => setStatement(""),
    onSettled: () => client.invalidateQueries({ queryKey: key }),
  });
  const data = query.data;
  if (teacher && data?.isTeacher && data.status !== "Approved") return null;
  return (
    <section className={styles.card}>
      <h2>
        <GraduationCap size={22} /> Đăng ký làm giáo viên
      </h2>
      {query.isPending ? (
        <p role="status">Đang tải thông tin đăng ký…</p>
      ) : query.isError ? (
        <p role="alert">
          Không thể tải hồ sơ. <button onClick={() => void query.refetch()}>Thử lại</button>
        </p>
      ) : (
        data && (
          <>
            {data.isTeacher !== teacher ? (
              <p role="status">Vai trò của bạn đã thay đổi. Hãy đăng nhập lại để cập nhật quyền.</p>
            ) : data.status === "Pending" ? (
              <p role="status">
                Đơn của bạn đang chờ quản trị viên xét duyệt.{" "}
                <button disabled={query.isFetching} onClick={() => void query.refetch()}>
                  Cập nhật
                </button>
              </p>
            ) : (
              <>
                {data.status === "Approved" && <p>Đơn gần nhất đã được duyệt.</p>}
                {data.status === "Rejected" && (
                  <p>
                    Đơn gần nhất chưa được duyệt.
                    {data.open && " Bạn có thể bổ sung thông tin và gửi lại."}
                  </p>
                )}
                {data.reviewNote && <p>Phản hồi từ quản trị viên · {data.reviewNote}</p>}
                {teacher ? null : !data.open ? (
                  <p>Hệ thống đang tạm ngừng nhận đơn.</p>
                ) : (
                  <form
                    onSubmit={(event) => {
                      event.preventDefault();
                      if (statement.trim() && !submit.isPending) submit.mutate();
                    }}
                  >
                    {data.instructions && <p>{data.instructions}</p>}
                    <label htmlFor="teaching-statement">Kinh nghiệm và nguyện vọng giảng dạy</label>
                    <textarea
                      id="teaching-statement"
                      rows={4}
                      maxLength={1500}
                      required
                      value={statement}
                      disabled={submit.isPending}
                      onChange={(event) => setStatement(event.target.value)}
                    />
                    <small>
                      {statement.length}/1.500 ký tự · Khi được duyệt, tài khoản sẽ chuyển từ Học
                      viên sang Giáo viên.
                    </small>
                    {submit.isError && (
                      <p role="alert">Không gửi được đơn. Hãy kiểm tra thông tin và thử lại.</p>
                    )}
                    <button
                      type="submit"
                      disabled={!statement.trim() || submit.isPending || query.isFetching}
                    >
                      {submit.isPending ? "Đang gửi…" : "Gửi đơn đăng ký"}
                    </button>
                  </form>
                )}
              </>
            )}
          </>
        )
      )}
    </section>
  );
}
