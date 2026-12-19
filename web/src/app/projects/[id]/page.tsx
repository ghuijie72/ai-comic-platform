import ProjectEditor from "./project-editor";

export default async function ProjectPage({ params }: PageProps<"/projects/[id]">) {
  const { id } = await params;
  return <ProjectEditor projectId={id} />;
}
