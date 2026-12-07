import { Button, EmptyState, StageHeader } from "@pactui/ui";
import type { LucideIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { AppFrame } from "../../app/AppFrame";
import { useLink } from "../../app/links";

/** Stage for packages that arrive in M2: registered now so the rail and routes are complete. */
export function makePlaceholder(nameKey: string, bodyKey: string, Icon: LucideIcon) {
  return function Placeholder() {
    const { t } = useTranslation();
    const link = useLink();
    return (
      <AppFrame
        stage={
          <>
            <StageHeader title={t(nameKey)} inspectorToggle={false} />
            <div className="web-scroll web-center">
              <EmptyState icon={<Icon />} title={t("m2.title")} description={t(bodyKey)} action={<Button {...link("/")}>{t("m2.backToOverview")}</Button>} />
            </div>
          </>
        }
      />
    );
  };
}
