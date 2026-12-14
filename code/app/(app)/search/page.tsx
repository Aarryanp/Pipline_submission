import type { Metadata } from "next";
import { getSessionUser } from "@/lib/auth";
import { PageHeader } from "@/components/page-header";
import { Loading } from "@/components/loading";
import { Reveal, Screen } from "@/components/screen";
import { SearchForm } from "./search-form";
import { findsLeftToday } from "@/lib/find-limit";
import { ClientsBack } from "@/components/clients-back";

export const metadata: Metadata = { title: "Find businesses · Pipline" };

export default function SearchPage() {
  return (
    <Screen>
      <ClientsBack />
      <PageHeader
        title="Find businesses"
        description="Pick what you offer, a kind of business and a city. Only businesses with a real, provable problem get a draft."
      />
      <Reveal fallback={<Loading rows={2} />}>
        <Form />
      </Reveal>
    </Screen>
  );
}

// Visitors who aren't signed in get an example run to watch instead.
async function Form() {
  const user = await getSessionUser();
  return <SearchForm signedIn={Boolean(user)} left={user ? await findsLeftToday(user.id) : undefined} />;
}
