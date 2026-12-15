"use strict";
const {key,upstream,endpoint,ApiError}=require("../lib/upstream");
module.exports=endpoint(async()=>{
  const secret=key("MOVIE_API");
  const url=new URL("https://api.themoviedb.org/3/movie/top_rated");
  url.searchParams.set("language","uk-UA");
  url.searchParams.set("page","1");
  const headers={accept:"application/json"};
  if(secret.startsWith("eyJ")||secret.startsWith("Bearer ")) headers.Authorization=secret.startsWith("Bearer ")?secret:"Bearer "+secret;
  else url.searchParams.set("api_key",secret);
  const data=await upstream(url,headers);
  if(!Array.isArray(data.results)) throw new ApiError(502,"Немає списку фільмів");
  return {source:"TMDB",ratingSource:"TMDB user votes (not IMDb)",results:data.results.slice(0,10).map(m=>({
    id:m.id,title:m.title||m.original_title,year:m.release_date?.slice(0,4),rating:m.vote_average,votes:m.vote_count,
    poster:m.poster_path&&/^\/[A-Za-z0-9._-]+$/.test(m.poster_path)?"https://image.tmdb.org/t/p/w185"+m.poster_path:null
  }))};
},3600);
