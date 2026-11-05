const API_BASE = "https://apidbmsproject.kavishkhurana.xyz/api";
async function apiRequest(endpoint,options={}) {
    try {
        const response = await fetch(`${API_BASE}${endpoint}`,{
            ...options,
            headers:{
                "Content-Type":"application/json",
                ...options.headers
            }
        });

        const result = await response.json();

        if(!response.ok || result.success === false) {
            throw new Error(result.message || "API request failed");
        }

        return result.data;

    } catch(error) {
        console.error("API Error:",error);
        throw error;
    }
}

const API = {
    health: () => apiRequest("/health"),

    getTables: () => apiRequest("/tables"),

    getDashboard: () => apiRequest("/dashboard"),

    getRecords: (resource) => apiRequest(`/${resource}`),

    addRecord: (resource,data) => apiRequest(`/${resource}`,{
        method:"POST",
        body:JSON.stringify(data)
    }),

    updateRecord: (resource,key,data) => apiRequest(`/${resource}`,{
        method:"PUT",
        body:JSON.stringify({key,data})
    }),

    deleteRecord: (resource,key) => apiRequest(`/${resource}`,{
        method:"DELETE",
        body:JSON.stringify({key})
    })
};
