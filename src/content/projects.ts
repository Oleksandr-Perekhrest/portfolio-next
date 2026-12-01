export type Project = {
    id: "authkit" | "inventory" | "cookalong";
    name: string;
    repoUrl: string;
    demo: { kind: "live" | "apk"; url: string };
    stack: readonly string[];
    image: string;
};

export const projects: readonly Project[] = [
    {
        id: "authkit",
        name: "authkit-next-express",
        repoUrl: "https://github.com/Oleksandr-Perekhrest/authkit-next-express",
        demo: { kind: "live", url: "https://authkit-web.vercel.app" },
        stack: ["Next.js", "Express", "PostgreSQL", "Docker"],
        image: "/projects/authkit.webp",
    },
    {
        id: "inventory",
        name: "inventory-react-rtk",
        repoUrl: "https://github.com/Oleksandr-Perekhrest/inventory-react-rtk",
        demo: {
            kind: "live",
            url: "https://warehouse-manager-demo.vercel.app",
        },
        stack: ["React", "Vite", "Redux Toolkit", "RTK Query"],
        image: "/projects/inventory.webp",
    },
    {
        id: "cookalong",
        name: "kitchen-helper-rn-mobx",
        repoUrl:
            "https://github.com/Oleksandr-Perekhrest/kitchen-helper-rn-mobx",
        demo: {
            kind: "apk",
            url: "https://github.com/Oleksandr-Perekhrest/kitchen-helper-rn-mobx/releases/latest",
        },
        stack: ["React Native", "MobX", "MMKV", "Maestro"],
        image: "/projects/cookalong.webp",
    },
];
