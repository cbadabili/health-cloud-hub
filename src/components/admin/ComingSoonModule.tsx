import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface ComingSoonModuleProps {
  title: string;
  description: string;
}

const ComingSoonModule = ({ title, description }: ComingSoonModuleProps) => (
  <Card>
    <CardHeader>
      <CardTitle>{title}</CardTitle>
    </CardHeader>
    <CardContent>
      <p className="font-medium">Coming soon</p>
      <p className="text-sm text-muted-foreground mt-1">{description}</p>
    </CardContent>
  </Card>
);

export default ComingSoonModule;
