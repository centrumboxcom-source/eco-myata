import { configured } from "@/lib/server";
import Readiness from "@/components/admin-readiness";

export const dynamic = "force-dynamic";

export default function Page() {
  return (
    <>
      <div className="admin-page-heading">
        <div>
          <h1>Готовність до запуску</h1>
          <p>Автоматична перевірка налаштувань перед прийманням замовлень.</p>
        </div>
      </div>
      <Readiness demo={!configured()} />
    </>
  );
}
