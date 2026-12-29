"use client";

import React from "react";
import { LocalizedDate } from "utils";
import { ConcertDetailsFragment } from "__generated__/graphql";
import EntityList, { EntityInfo } from "components/common/entityList";
import { concertArtistInfo, searchConcert } from "../../../graphql/concert";
import { getFragmentData, graphql } from "__generated__";
import { useApolloClient } from "@apollo/client";
import { invalidateConcertLists, revalidateConcertPages } from "./cache";

export default function ConcertList() {
  function descFn(concert: ConcertDetailsFragment) {
    const artistStr = concert.mainArtists
      .map((mainArtist) => {
        const artistData = getFragmentData(concertArtistInfo, mainArtist);
        return artistData.artist.name;
      })
      .join(", ");
    const localizedDate = new LocalizedDate(new Date(new Date(concert.startTime + "Z")));
    return `${
      concert.title
    } (${artistStr}) on ${localizedDate.getMonthString()} ${localizedDate.getDateString()}, ${localizedDate.getYearString()} ${localizedDate.getTimeString()}`;
  }

  const client = useApolloClient();
  return (
    <EntityList
      entityInfo={
        new EntityInfo<ConcertDetailsFragment>(
          "Concert",
          "Concerts",
          "concerts",
          searchConcert,
          deleteConcert
        )
      }
      onDeleted={async () => {
        invalidateConcertLists(client.cache);
        await revalidateConcertPages();
      }}
      descFn={descFn}
    />
  );
}

const deleteConcert = graphql(`
  mutation deleteConcert($id: Uuid!) {
    deleteConcertArtists(where: { concert: { id: { eq: $id } } }) {
      id
    }
    deleteConcert(id: $id) {
      id
    }
  }
`);
