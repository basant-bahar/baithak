import React from "react";
import ConcertView from "components/concert/concertView";
import { ssrApolloClient } from "../../apollo-client";
import { getConcertView } from "graphql/concert";

interface ViewConcertProps {
  params: Promise<{ id: string }>;
}

export default async function ViewConcert(props: ViewConcertProps) {
  const id = (await props.params).id;
  const concert = await getConcertFor(id);

  if (!concert) return null;

  return (
    <div className="main-container">
      <ConcertView concert={concert} />
    </div>
  );
}

async function getConcertFor(id: string) {
  const { data } = await ssrApolloClient.query({
    query: getConcertView,
    variables: { id },
  });
  return data.concert;
}
