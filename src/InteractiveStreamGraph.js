import React, { Component } from "react";
import * as d3 from "d3";

class InteractiveStreamGraph extends Component {
  constructor(props) {
    super(props);
    this.svgRef = React.createRef();
    this.tooltipRef = React.createRef();
  }
  componentDidMount() {
    this.renderChart();
  }
  componentDidUpdate() {
    this.renderChart();
  }
  renderChart = () => {
    const chartData = this.props.csvData;
    console.log("Rendering chart with data:", chartData);
    // if empty 
    if (!chartData || chartData.length === 0) {
      return;
    }
    d3.select(this.svgRef.current).selectAll("*").remove();
    if (this.tooltipRef.current) {
      this.tooltipRef.current.innerHTML = "";
    }
    const llmModels = ["GPT-4", "Gemini", "PaLM-2", "Claude", "LLaMA-3.1"];
    const colors = {
      "GPT-4": "#e41a1c",
      "Gemini": "#377eb8",
      "PaLM-2": "#4daf4a",
      "Claude": "#984ea3",
      "LLaMA-3.1": "#ff7f00"
    };
    const margin = { top: 20, right: 200, bottom: 40, left: 60 };
    const width = 600 - margin.left - margin.right;
    const height = 500 - margin.top - margin.bottom;

    const svg = d3.select(this.svgRef.current);
    const g = svg.append("g")
      .attr("transform", `translate(${margin.left},${margin.top})`);

    const data = chartData.map(d => {
      const dateValue = d.Date instanceof Date ? d.Date : new Date(d.Date);
      return {
        date: dateValue,
        ...llmModels.reduce((acc, model) => {
          acc[model] = +d[model] || 0;
          return acc;
        }, {})
      };
    }).sort((a, b) => a.date - b.date); 

    const stack = d3.stack()
      .keys(llmModels)
      .order(d3.stackOrderNone)
      .offset(d3.stackOffsetWiggle);

    const stackedData = stack(data);
    const xScale = d3.scaleTime()
      .domain(d3.extent(data, d => d.date))
      .range([0, width]);

    const yScale = d3.scaleLinear()
      .domain([
        d3.min(stackedData, d => d3.min(d, d => d[0])),
        d3.max(stackedData, d => d3.max(d, d => d[1]))
      ])
      .range([height, 0]);
    const area = d3.area()
      .x(d => xScale(d.data.date))
      .y0(d => yScale(d[0]))
      .y1(d => yScale(d[1]))
      .curve(d3.curveBasis);
    const paths = g.selectAll(".stream")
      .data(stackedData)
      .enter()
      .append("path")
      .attr("class", "stream")
      .attr("d", area)
      .attr("fill", d => colors[d.key])
      .attr("opacity", 0.8)
      .on("mouseover", function(event, d) {
        d3.select(this).attr("opacity", 1);
        showTooltip(event, d);
      })
      .on("mousemove", function(event, d) {
        updateTooltipPosition(event);
      })
      .on("mouseout", function(event, d) {
        d3.select(this).attr("opacity", 0.8);
        hideTooltip();
      });

    const xAxis = d3.axisBottom(xScale)
      .tickFormat(d3.timeFormat("%b"));
    
    g.append("g")
      .attr("class", "x-axis")
      .attr("transform", `translate(0,${height})`)
      .call(xAxis);
    const yAxis = d3.axisLeft(yScale);
    
    g.append("g")
      .attr("class", "y-axis")
      .call(yAxis);

    const legend = svg.append("g")
      .attr("class", "legend")
      .attr("transform", `translate(${width + margin.left + 20}, ${margin.top})`);

    const legendOrder = stackedData.map(d => d.key);
    const legendItems = legend.selectAll(".legend-item")
      .data(legendOrder)
      .enter()
      .append("g")
      .attr("class", "legend-item")
      .attr("transform", (d, i) => `translate(0, ${i * 25})`);

    legendItems.append("rect")
      .attr("width", 18)
      .attr("height", 18)
      .attr("fill", d => colors[d]);

    legendItems.append("text")
      .attr("x", 25)
      .attr("y", 9)
      .attr("dy", "0.35em")
      .style("font-size", "12px")
      .text(d => d);
    const showTooltip = (event, d) => {
      const tooltip = d3.select(this.tooltipRef.current);
      tooltip.style("display", "block");

      const modelData = data.map(item => ({
        date: item.date,
        value: +item[d.key] || 0
      }));
      tooltip.selectAll("*").remove();

      const tooltipWidth = 250;
      const tooltipHeight = 180;
      const tooltipMargin = { top: 10, right: 10, bottom: 35, left: 45 };

      const tooltipSvg = tooltip.append("svg")
        .attr("width", tooltipWidth)
        .attr("height", tooltipHeight);

      const tooltipXScale = d3.scaleBand()
        .domain(modelData.map((d, i) => i))
        .range([tooltipMargin.left, tooltipWidth - tooltipMargin.right])
        .paddingInner(0.1)
        .paddingOuter(0.1);

      const tooltipYScale = d3.scaleLinear()
        .domain([0, d3.max(modelData, d => d.value)])
        .nice()
        .range([tooltipHeight - tooltipMargin.bottom, tooltipMargin.top]);
      tooltipSvg.selectAll(".bar")
        .data(modelData)
        .enter()
        .append("rect")
        .attr("class", "bar")
        .attr("x", (d, i) => tooltipXScale(i))
        .attr("y", d => tooltipYScale(d.value))
        .attr("width", tooltipXScale.bandwidth())
        .attr("height", d => tooltipHeight - tooltipMargin.bottom - tooltipYScale(d.value))
        .attr("fill", colors[d.key]);

      const tooltipXAxis = d3.axisBottom(tooltipXScale)
        .tickFormat(d => d3.timeFormat("%b")(modelData[d].date));
      tooltipSvg.append("g")
        .attr("class", "tooltip-x-axis")
        .attr("transform", `translate(0,${tooltipHeight - tooltipMargin.bottom})`)
        .call(tooltipXAxis)
        .selectAll("text")
        .style("font-size", "9px")
        .attr("dy", "0.35em");
      const tooltipYAxis = d3.axisLeft(tooltipYScale)
        .ticks(5);
      
      tooltipSvg.append("g")
        .attr("class", "tooltip-y-axis")
        .attr("transform", `translate(${tooltipMargin.left},0)`)
        .call(tooltipYAxis)
        .selectAll("text")
        .style("font-size", "9px");

      updateTooltipPosition(event);
    };
    const updateTooltipPosition = (event) => {
      const tooltip = d3.select(this.tooltipRef.current);
      const tooltipWidth = 250;
      const tooltipHeight = 180;
            const container = this.svgRef.current.parentElement;
      const rect = container.getBoundingClientRect();
      const x = event.clientX - rect.left;
      const y = event.clientY - rect.top;
            const offsetX = 15;
      const offsetY = -tooltipHeight / 2;
      tooltip
        .style("left", `${x + offsetX}px`)
        .style("top", `${y + offsetY}px`);
    };
    const hideTooltip = () => {
      d3.select(this.tooltipRef.current).style("display", "none");
    };
  };
  render() {
    return (
      <div style={{ position: "relative" }}>
        <svg 
          ref={this.svgRef}
          style={{ width: 600, height: 500 }} 
          className="svg_parent"
        />
        <div
          ref={this.tooltipRef}
          style={{
            position: "absolute",
            display: "none",
            backgroundColor: "white",
            border: "1px solid #ccc",
            borderRadius: "4px",
            padding: "10px",
            boxShadow: "0 2px 8px rgba(0,0,0,0.15)",
            pointerEvents: "none",
            zIndex: 1000
          }}
        />
      </div>
    );
  }
}
export default InteractiveStreamGraph;