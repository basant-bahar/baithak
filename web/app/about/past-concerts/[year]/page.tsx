import React from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import PageHeader from "components/common/pageHeader";
import { graphql, getFragmentData } from "__generated__";
import { ssrApolloClient } from "../../../apollo-client";
import { ConcertCard } from "components/concert/concertCard";
import { getServerDateTime, organizationYear, startOfOrganizationYear } from "utils";

interface PastConcertsProps {
  params: Promise<{ year: string }>;
}

export default async function PastConcerts(props: PastConcertsProps) {
  const selectedYear = Number((await props.params).year);
  if (!Number.isInteger(selectedYear)) notFound();
  const firstAndLastConcert = await getFirstAndLastConcertDate();
  const pastConcertsData = await getPastConcertsByYear(selectedYear);

  if (!firstAndLastConcert || !pastConcertsData) return null;

  function range(start: number, end: number): number[] {
    const arr = [];
    for (let i = end - 1; i >= start; i--) {
      arr.push(i);
    }
    return arr;
  }

  const renderTabs = () => {
    const currentYear = organizationYear();

    const startYear = Math.min(
      firstAndLastConcert.firstConcert ? organizationYear(new Date(firstAndLastConcert.firstConcert.startTime + "Z")) : currentYear,
      currentYear
    );

    const endYear = Math.min(
      firstAndLastConcert.lastConcert ? organizationYear(new Date(firstAndLastConcert.lastConcert.startTime + "Z")) : currentYear,
      currentYear
    );

    return range(startYear, endYear).map((year, i) => {
      const isActive = year === selectedYear;
      const linkHref = `/about/past-concerts/${year}`;
      return (
        <Link
          key={year}
          href={linkHref}
          className={`color-primary tab tab-bordered ml-2 ${
            isActive
              ? "active active: text-primary border-primary-dark"
              : "border-slate-200 text-slate-400"
          }`}
        >
          {year}
        </Link>
      );
    });
  };

  const renderCards = () => {
    return pastConcertsData.map((concertData) => {
      const concert = getFragmentData(pastConcertDetail, concertData);
      return concert && <ConcertCard key={concert.id} concert={concert} />;
    });
  };

  return (
    <div className="main-container">
      <PageHeader title="Past Concerts" />
      <div className="flex justify-center artist-tabs tabs text-center mb-12">{renderTabs()}</div>
      <div className="grid grid-cols-3 gap-4 max-xs:grid-cols-2">{renderCards()}</div>
    </div>
  );
}

const firstAndLastConcertDate = graphql(`
  query concertYearList {
    firstConcert: concerts(
      where: { publish: { eq: true } }
      orderBy: { startTime: ASC }
      limit: 1
    ) {
      id
      startTime
    }
    lastConcert: concerts(
      where: { publish: { eq: true } }
      orderBy: { startTime: DESC }
      limit: 1
    ) {
      id
      startTime
    }
  }
`);

const pastConcertDetail = graphql(`
  fragment PastConcertDetail on Concert {
    id
    title
    photoUrl
    startTime
    concertArtists {
      artist {
        title
        name
      }
    }
  }
`);

const concertsBetweenDates = graphql(`
  query concertsBetweenDates($start: LocalDateTime, $end: LocalDateTime) {
    concerts(
      where: {
        and: [
          { startTime: { gte: $start } }
          { startTime: { lt: $end } }
          { publish: { eq: true } }
        ]
      }
    ) {
      ...PastConcertDetail
    }
  }
`);

async function getPastConcertsByYear(year: number) {
  const startDate = startOfOrganizationYear(year);
  const endDate = startOfOrganizationYear(year + 1);
  if (!Number.isFinite(startDate.getTime()) || !Number.isFinite(endDate.getTime())) notFound();

  const { data } = await ssrApolloClient.query({
    query: concertsBetweenDates,
    variables: {
      start: getServerDateTime(startDate),
      end: getServerDateTime(endDate),
    },
  });

  return data && data.concerts;
}

async function getFirstAndLastConcertDate() {
  const { data } = await ssrApolloClient.query({ query: firstAndLastConcertDate });

  if (!data || !data.firstConcert || !data.lastConcert) return null;

  return { firstConcert: data.firstConcert[0], lastConcert: data.lastConcert[0] };
}
