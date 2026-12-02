// outsource dependencies
import { siGithub } from "simple-icons";

type GitHubIconProps = {
    size?: number;
};

export default function GitHubIcon({ size = 18 }: GitHubIconProps) {
    return (
        <svg
            aria-hidden
            width={size}
            height={size}
            viewBox="0 0 24 24"
            fill="currentColor"
        >
            <path d={siGithub.path} />
        </svg>
    );
}
