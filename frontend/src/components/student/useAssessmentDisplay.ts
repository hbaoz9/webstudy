import { useEffect, useState } from "react";
import { getStudentResult, listOwnAttempts, type Attempt, type StudentResult } from "../../service/api/attempts";

export function useAssessmentDisplay(distributionId: string, userId: string) {
  const [retry, setRetry] = useState(0);
  const [state, setState] = useState<{ attempt?: Attempt; result?: StudentResult; error?: boolean } | null>(null);
  useEffect(() => {
    let live = true;
    setState(null);
    void listOwnAttempts(distributionId).then(async page => {
      const attempt = page.data[0];
      if (!attempt || attempt.status === "IN_PROGRESS") return { attempt };
      const result = await getStudentResult(distributionId).catch(() => undefined);
      return { attempt, result };
    }).then(next => { if (live) setState(next); }).catch(() => { if (live) setState({ error: true }); });
    return () => { live = false; };
  }, [distributionId, userId, retry]);
  return { state, retry: () => setRetry(value => value + 1) };
}
