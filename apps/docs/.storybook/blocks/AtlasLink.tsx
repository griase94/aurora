/**
 * A link to the Aurora Atlas from MDX prose (the Welcome page): to an Atlas
 * page with `id`, else to the Atlas's front door. A
 * Handbook served alone has no Atlas beside it, so the words stand without a
 * link rather than pointing at the Handbook itself.
 */
import React from "react";
import { atlasHref } from "../../src/lib/kit/handbuch/links";

export function KitAtlasLink({
  id,
  children,
}: {
  id?: string;
  children: React.ReactNode;
}) {
  const href = atlasHref(id);
  return href ? (
    <a href={href} target="_top">
      {children}
    </a>
  ) : (
    <>{children}</>
  );
}
