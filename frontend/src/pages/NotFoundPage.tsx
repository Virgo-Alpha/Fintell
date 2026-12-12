import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { StateBlock } from "@/components/StateBlocks";

export default function NotFoundPage() {
  return (
    <div className="px-6">
      <StateBlock
        eyebrow="Error 404"
        title="This page was never written."
        body="The link may be mistyped, or the article it pointed to has been withdrawn."
        testId="page-not-found"
      >
        <Button asChild data-testid="link-back-home">
          <Link to="/">Back to the front page</Link>
        </Button>
      </StateBlock>
    </div>
  );
}
