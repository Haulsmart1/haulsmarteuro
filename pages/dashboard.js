export default function DashboardRedirect() {
  return null;
}

export async function getServerSideProps() {
  return { redirect: { destination: "/exchange/dashboard/", permanent: false } };
}
